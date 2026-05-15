import { supabase } from './supabase';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!;

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('浏览器不支持 Web Push');
  }

  const registrations = await navigator.serviceWorker.getRegistrations();
  if (registrations.length === 0) {
    throw new Error('Service Worker 未就绪。请确保：\n1. 已运行 npm run build && npm run start\n2. 或者在 dev 模式下禁用了 disable: process.env.NODE_ENV === "development"\n3. 使用 HTTPS 或 localhost 访问');
  }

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
