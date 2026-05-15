'use client';

import { useState, useEffect } from 'react';
import { Bell, BellOff, Loader2, Check, AlertCircle, X } from 'lucide-react';
import { subscribeToPush, unsubscribeFromPush } from '@/lib/push';
import { motion, AnimatePresence } from 'framer-motion';

export default function NotificationBell() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'active' | 'denied'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    const checkAndRegisterSW = async () => {
      if (!('serviceWorker' in navigator)) return;

      try {
        // Force register just in case auto-registration didn't work
        const registration = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;

        if (Notification.permission === 'granted') {
          const sub = await registration.pushManager.getSubscription();
          setStatus(sub ? 'active' : 'idle');
        } else if (Notification.permission === 'denied') {
          setStatus('denied');
        }
      } catch (err) {
        console.error('Service Worker registration/check failed:', err);
      }
    };
    checkAndRegisterSW();
  }, []);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleToggle = async () => {
    if (status === 'loading') return;
    setError(null);

    if (status === 'active') {
      setStatus('loading');
      try {
        await unsubscribeFromPush();
        setStatus('idle');
        showFeedback('已成功关闭提醒');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(err);
        setStatus('active');
        setError({
          title: '关闭失败',
          message: message
        });
      }
      return;
    }

    setStatus('loading');
    try {
      await subscribeToPush();
      setStatus('active');
      showFeedback('提醒系统已就绪！');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(err);
      setStatus('idle');
      
      const isDev = process.env.NODE_ENV === 'development';
      const isSWError = message.includes('Service Worker 未就绪');

      if (isDev && isSWError) {
        setError({
          title: '服务未就绪 (Dev Mode)',
          message: '检测到当前处于开发模式，Service Worker 默认未启动。请运行 npm run build && npm run start 进行测试。'
        });
      } else {
        setError({
          title: '提醒系统启动失败',
          message: isSWError 
            ? '浏览器未检测到 Service Worker 运行。请确保您正在使用 HTTPS 访问并刷新页面重试。' 
            : message
        });
      }
    }
  };

  if (status === 'denied') {
    return (
      <div className="group relative">
        <button disabled className="p-2 rounded-full text-slate-600 cursor-not-allowed">
          <BellOff size={20} />
        </button>
        <span className="absolute top-full right-0 mt-2 whitespace-nowrap bg-slate-800 text-slate-200 text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
          通知权限被拒绝，请在浏览器设置中开启
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-end">
      <button 
        onClick={handleToggle}
        disabled={status === 'loading'}
        className={`p-2 rounded-full transition-all duration-300 relative ${
          status === 'active' 
            ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 ring-1 ring-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]' 
            : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
        } ${status === 'loading' ? 'cursor-wait' : 'cursor-pointer'}`}
      >
        {status === 'loading' ? (
          <Loader2 size={20} className="animate-spin" />
        ) : status === 'active' ? (
          <>
            <Bell size={20} className="animate-[pulse_2s_infinite]" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full border-2 border-slate-900" />
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping opacity-75" />
          </>
        ) : (
          <Bell size={20} />
        )}
      </button>

      <AnimatePresence mode="wait">
        {error ? (
          <motion.div
            key="error-card"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="absolute top-full right-0 mt-4 w-80 bg-slate-900/90 backdrop-blur-xl border border-red-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-2xl p-5 z-[60] overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
            <div className="flex justify-between items-start mb-2">
              <h4 className="text-red-400 font-semibold text-sm flex items-center gap-2">
                <AlertCircle size={16} />
                {error.title}
              </h4>
              <button 
                onClick={() => setError(null)}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              {error.message}
            </p>
          </motion.div>
        ) : feedback ? (
          <motion.div
            key="feedback-toast"
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-full right-0 mt-3 whitespace-nowrap bg-slate-800 text-slate-100 text-xs py-2 px-3 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2 z-50"
          >
            {status === 'active' && !feedback.includes('失败') ? (
              <Check size={14} className="text-emerald-400" />
            ) : null}
            {feedback}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
