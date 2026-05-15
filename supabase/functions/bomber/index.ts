import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import webPush from "https://esm.sh/web-push@3.6.1";

interface Habit {
  id: string;
  name: string;
  user_id: string;
  max_interval: number;
  last_log_at: string;
}

interface Subscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

serve(async (req: Request) => {
  console.log("[Bomber] Triggered");
  
  try {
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

    const url = new URL(req.url);
    const force = url.searchParams.get("force") === "true";
    
    // 北京时间 (UTC+8)
    const currentHour = (new Date().getUTCHours() + 8) % 24;
    console.log(`[Bomber] Current hour (Beijing): ${currentHour}`);

    if (!force && currentHour < 8 && currentHour > 0) {
      console.log("[Bomber] Quiet hours, skipping.");
      return new Response("Not in bombing hours (08:00-24:00)", { status: 200 });
    }

    // 1. Fetch habits in "Bombing" state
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
    if (!habits) throw new Error("No habits found");

    const now = new Date();
    const bombingHabits = (habits as Habit[]).filter((h: Habit) => {
      if (force) return true;
      const lastLog = new Date(h.last_log_at);
      const deadline = new Date(lastLog.getTime() + h.max_interval * 24 * 60 * 60 * 1000);
      return deadline <= now;
    });

    console.log(`[Bomber] Found ${bombingHabits.length} habits in bombing state.`);

    if (bombingHabits.length === 0) {
      return new Response("No habits in bombing state", { status: 200 });
    }

    // 2. Group by user and fetch subscriptions
    const userIds = [...new Set(bombingHabits.map((h: Habit) => h.user_id))];
    const { data: subs, error: subsError } = await supabase
      .from("subscriptions")
      .select("*")
      .in("user_id", userIds);

    if (subsError) throw subsError;
    console.log(`[Bomber] Found ${subs?.length || 0} subscriptions for affected users.`);

    if (!subs || subs.length === 0) {
      return new Response("No subscriptions found for users in bombing state", { status: 200 });
    }

    // 3. Send Pushes
    let successCount = 0;
    let failCount = 0;

    const pushPromises = bombingHabits.flatMap((habit: Habit) => {
      const userSubs = (subs as Subscription[]).filter((s: Subscription) => s.user_id === habit.user_id);
      return userSubs.map(async (sub: Subscription) => {
        const payload = JSON.stringify({
          title: "🚨 生死线警告：该打卡了！",
          body: `你的习惯 [${habit.name}] 已达到最大间隔。如果不打卡，每小时都会轰炸你！`,
          url: `/habit/${habit.id}`,
          requireInteraction: true
        });

        try {
          await webPush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth }
            },
            payload
          );
          successCount++;
        } catch (err: any) {
          failCount++;
          console.error(`[Bomber] Push failed for ${sub.endpoint}:`, err.message);
          if (err.statusCode === 410 || err.statusCode === 404) {
            console.log(`[Bomber] Subscription expired, deleting: ${sub.id}`);
            await supabase.from("subscriptions").delete().eq("id", sub.id);
          }
        }
      });
    });

    await Promise.all(pushPromises);

    console.log(`[Bomber] Completed. Success: ${successCount}, Failed: ${failCount}`);

    return new Response(JSON.stringify({ 
      success: true, 
      bombing_habits: bombingHabits.length,
      notifications_sent: successCount,
      notifications_failed: failCount
    }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[Bomber] Fatal error:", err.message);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
