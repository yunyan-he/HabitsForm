import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import webPush from "https://esm.sh/web-push@3.6.1";

interface Habit {
  id: string;
  name: string;
  user_id: string;
  max_interval: number;
  reminder_times: string[];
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
  console.log("[Bomber] Triggered at:", new Date().toISOString());
  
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
    const now = new Date();
    const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const currentHour = beijingTime.getUTCHours();
    const currentMinute = beijingTime.getUTCMinutes();
    const currentTimeStr = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
    const currentHourStr = `${currentHour.toString().padStart(2, '0')}:00`;

    console.log(`[Bomber] Beijing Time: ${currentTimeStr}`);

    // 1. 获取所有习惯
    const { data: habits, error: habitsError } = await supabase
      .from("habits")
      .select(`id, name, user_id, max_interval, reminder_times, last_log_at`);

    if (habitsError) throw habitsError;
    if (!habits) return new Response("No habits found", { status: 200 });

    const habitsToNotify: { habit: Habit; type: 'bomb' | 'reminder' }[] = [];

    for (const h of (habits as Habit[])) {
      const lastLog = new Date(h.last_log_at);
      
      // 自然天计算 (UTC+8)
      const lastLogBJ = new Date(lastLog.getTime() + 8 * 60 * 60 * 1000);
      const lastLogMidnight = new Date(lastLogBJ.getUTCFullYear(), lastLogBJ.getUTCMonth(), lastLogBJ.getUTCDate()).getTime();
      
      const nowMidnight = new Date(beijingTime.getUTCFullYear(), beijingTime.getUTCMonth(), beijingTime.getUTCDate()).getTime();
      
      const diffDays = Math.round((nowMidnight - lastLogMidnight) / (1000 * 60 * 60 * 24));

      // 判定逻辑
      if (diffDays >= h.max_interval) {
        // 超过/达到间隔 -> 进入“轰炸模式”
        // 只有在 08:00 - 24:00 之间轰炸
        if (force || (currentHour >= 8 && currentHour < 24)) {
          habitsToNotify.push({ habit: h, type: 'bomb' });
        }
      } else {
        // 在间隔内 -> 进入“普通提醒模式”
        // 检查当前小时是否匹配用户设置的提醒时间点
        // 注意：这里假设 Cron 每小时运行一次，所以我们只匹配小时部分
        const shouldRemind = h.reminder_times?.some(time => {
          const [hStr] = time.split(':');
          return parseInt(hStr) === currentHour;
        });

        if (shouldRemind) {
          habitsToNotify.push({ habit: h, type: 'reminder' });
        }
      }
    }

    console.log(`[Bomber] Found ${habitsToNotify.length} notifications to send.`);

    if (habitsToNotify.length === 0) {
      return new Response("No notifications needed at this time", { status: 200 });
    }

    // 2. 分组发送通知
    const userIds = [...new Set(habitsToNotify.map(n => n.habit.user_id))];
    const { data: subs, error: subsError } = await supabase
      .from("subscriptions")
      .select("*")
      .in("user_id", userIds);

    if (subsError) throw subsError;
    if (!subs || subs.length === 0) {
      return new Response("No subscriptions found", { status: 200 });
    }

    let successCount = 0;
    let failCount = 0;

    const pushPromises = habitsToNotify.flatMap(({ habit, type }) => {
      const userSubs = (subs as Subscription[]).filter(s => s.user_id === habit.user_id);
      
      const payload = JSON.stringify({
        title: type === 'bomb' ? "🚨 生死线警告：该打卡了！" : "💡 习惯提醒",
        body: type === 'bomb' 
          ? `[${habit.name}] 已超过截止日期！如果不打卡，每小时都会轰炸你直到跨天。`
          : `又是优秀的一天，别忘了完成你的习惯：[${habit.name}]`,
        url: `/habit/${habit.id}`,
        requireInteraction: type === 'bomb'
      });

      return userSubs.map(async (sub) => {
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
          if (err.statusCode === 410 || err.statusCode === 404) {
            await supabase.from("subscriptions").delete().eq("id", sub.id);
          }
        }
      });
    });

    await Promise.all(pushPromises);

    return new Response(JSON.stringify({ 
      success: true, 
      notifications_sent: successCount,
      notifications_failed: failCount
    }), { headers: { "Content-Type": "application/json" } });

  } catch (err: any) {
    console.error("[Bomber] Fatal error:", err.message);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
