import { serve } from "https://deno.land/std@0.131.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { webPush } from "https://esm.sh/web-push@3.6.1";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

webPush.setVapidDetails(
  "mailto:example@yourdomain.com",
  vapidPublicKey,
  vapidPrivateKey
);

serve(async (req) => {
  try {
    const currentHour = new Date().getUTCHours() + 8; // 北京时间
    if (currentHour < 8 && currentHour > 0) {
      return new Response("Not in bombing hours (08:00-24:00)", { status: 200 });
    }

    // 1. Fetch habits in "Bombing" state
    // last_log_at + max_interval <= now
    const { data: habits, error: habitsError } = await supabase
      .from("habits")
      .select(`
        id, 
        name, 
        user_id, 
        max_interval, 
        last_log_at
      `);

    if (habitsError) throw habitsError;

    const bombingHabits = habits.filter(h => {
      const lastLog = new Date(h.last_log_at);
      const deadline = new Date(lastLog.getTime() + h.max_interval * 24 * 60 * 60 * 1000);
      return deadline <= new Date();
    });

    if (bombingHabits.length === 0) {
      return new Response("No habits in bombing state", { status: 200 });
    }

    // 2. Group by user and fetch subscriptions
    const userIds = [...new Set(bombingHabits.map(h => h.user_id))];
    const { data: subs, error: subsError } = await supabase
      .from("subscriptions")
      .select("*")
      .in("user_id", userIds);

    if (subsError) throw subsError;

    // 3. Send Pushes
    const pushPromises = bombingHabits.flatMap(habit => {
      const userSubs = subs.filter(s => s.user_id === habit.user_id);
      return userSubs.map(sub => {
        const payload = JSON.stringify({
          title: "🚨 生死线警告：该打卡了！",
          body: `你的习惯 [${habit.name}] 已达到最大间隔。如果不打卡，每小时都会轰炸你！`,
          url: `/habit/${habit.id}`,
          requireInteraction: true
        });

        return webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          payload
        ).catch(err => {
          console.error(`Push failed for ${sub.endpoint}:`, err);
          if (err.statusCode === 410 || err.statusCode === 404) {
            // Delete expired subscriptions
            return supabase.from("subscriptions").delete().eq("id", sub.id);
          }
        });
      });
    });

    await Promise.all(pushPromises);

    return new Response(JSON.stringify({ success: true, count: bombingHabits.length }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
