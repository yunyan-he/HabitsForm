import { supabase } from './supabase';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!;

function urlBase64ToUint8Array(base64String: string) {
  if (!base64String || base64String === 'undefined' || base64String === 'null') {
    throw new Error('VAPID 公钥缺失，请检查环境变量 NEXT_PUBLIC_VAPID_PUBLIC_KEY');
  }
  
  // 调试日志
  console.log(`[Push Debug] Raw Key: ${base64String.substring(0, 10)}... (Length: ${base64String.length})`);

  try {
    // 1. 彻底移除所有非 Base64 字符（包括引号、空格、换行、等号）
    const base64 = base64String.replace(/[^a-zA-Z0-9\-_]/g, '')
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    
    // 2. 重新计算补位
    const pad = base64.length % 4;
    const paddedBase64 = pad ? base64 + '===='.substring(pad) : base64;
    
    // 3. 解码
    const rawData = window.atob(paddedBase64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  } catch (err) {
    console.error('VAPID Key Decode Error:', err);
    throw new Error(`VAPID 解码失败: ${err instanceof Error ? err.message : '格式错误'}`);
  }
}

export async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('浏览器不支持 Web Push');
  }

  // Ensure SW is registered
  await navigator.serviceWorker.register('/sw.js').catch(err => {
    console.error('Manual SW register failed:', err);
  });

  const registration = await navigator.serviceWorker.ready;
  
  // Check if already subscribed
  let subscription = await registration.pushManager.getSubscription();
  
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('请先登录');

  const json = subscription.toJSON();
  
  const { error } = await supabase.from('subscriptions').upsert({
    user_id: user.id,
    endpoint: json.endpoint,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth
  }, { onConflict: 'user_id,endpoint' });

  if (error) throw error;
  
  return subscription;
}

export async function unsubscribeFromPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return;
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();

  if (subscription) {
    const endpoint = subscription.endpoint;
    const success = await subscription.unsubscribe();
    
    if (success) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('subscriptions')
          .delete()
          .match({ user_id: user.id, endpoint });
      }
    }
    return success;
  }
  return false;
}
