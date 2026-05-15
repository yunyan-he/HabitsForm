'use client';

import { useState, useEffect } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { subscribeToPush } from '@/lib/push';

export default function NotificationBell() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'active' | 'denied'>('idle');

  useEffect(() => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') setStatus('active');
      else if (Notification.permission === 'denied') setStatus('denied');
    }
  }, []);

  const handleSubscribe = async () => {
    setStatus('loading');
    try {
      await subscribeToPush();
      setStatus('active');
      alert('轰炸系统已就绪！');
    } catch (err: any) {
      console.error(err);
      setStatus('idle');
      alert('开启失败: ' + err.message);
    }
  };

  if (status === 'denied') return <BellOff className="text-red-500 opacity-50" size={20} />;

  return (
    <button 
      onClick={handleSubscribe}
      disabled={status === 'loading' || status === 'active'}
      className={`p-2 rounded-full transition-all relative ${
        status === 'active' ? 'text-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20' : 'text-slate-400 hover:bg-slate-800'
      }`}
    >
      {status === 'loading' ? (
        <Loader2 size={20} className="animate-spin" />
      ) : (
        <>
          <Bell size={20} />
          {status === 'active' && (
            <>
              <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-slate-900" />
              <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-slate-900 animate-ping" />
            </>
          )}
        </>
      )}
    </button>
  );
}
