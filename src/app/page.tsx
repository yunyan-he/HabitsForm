'use client';

import { useState, useEffect } from 'react';
import HabitCard from '@/components/HabitCard';
import CreateHabitModal from '@/components/CreateHabitModal';
import { Plus, Loader2, UserCircle, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHabits } from '@/hooks/useHabits';
import { supabase } from '@/lib/supabase';
import NotificationBell from '@/components/NotificationBell';
import AuthModal from '@/components/AuthModal';
import LogForm from '@/components/LogForm';
import LogoutConfirmModal from '@/components/LogoutConfirmModal';

export default function Home() {
  const { habits, loading, addHabit, logHabit, refresh } = useHabits();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [loggingHabitId, setLoggingHabitId] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    // 获取当前登录用户
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    // 监听登录状态变化
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (_event === 'SIGNED_IN') {
        setIsAuthModalOpen(false);
        refresh();
      }
    });

    return () => subscription.unsubscribe();
  }, [refresh]);

  const handleLogout = async () => {
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = async () => {
    await supabase.auth.signOut();
    setIsLogoutModalOpen(false);
    refresh();
  };

  return (
    <main className="max-w-[1600px] mx-auto px-6 md:px-12 py-12 pb-32 min-h-screen">
      <header className="mb-16 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-2 flex items-center gap-2">
            HABITS<span className="bg-emerald-500 text-slate-900 px-3 py-1 rounded-2xl text-3xl md:text-4xl">FORM</span>
          </h1>
          <p className="text-slate-500 text-sm md:text-base font-medium tracking-wide">
            STAY HARD. <span className="opacity-30 mx-2">|</span> 坚持很难，但如果你够狠，就不难。
          </p>
        </div>
        <div className="flex items-center gap-4 bg-slate-800/40 p-2 md:p-3 rounded-[2rem] border border-slate-700/50 backdrop-blur-md self-end md:self-auto">
          <NotificationBell />
          <div className="w-[1px] h-6 bg-slate-700" />
          {user ? (
            <button 
              onClick={handleLogout}
              className="group relative w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/50 flex items-center justify-center overflow-hidden hover:bg-red-500/10 hover:border-red-500/50 transition-all"
            >
              <span className="text-emerald-500 font-bold group-hover:hidden text-xl">
                {(user.email?.split('@')[0] || 'U').toUpperCase()[0]}
              </span>
              <span className="hidden group-hover:block text-red-500 text-[10px] font-black uppercase">
                OUT
              </span>
            </button>
          ) : (
            <button 
              onClick={() => setIsAuthModalOpen(true)}
              className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden hover:border-emerald-500 transition-colors"
            >
              <UserCircle size={28} className="text-slate-400" />
            </button>
          )}
        </div>
      </header>

      <section className="mb-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="animate-spin text-emerald-500" size={48} />
            <p className="text-slate-500 font-medium animate-pulse">正在唤醒你的意志力...</p>
          </div>
        ) : habits.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8">
            {habits.map((habit) => (
              <HabitCard 
                key={habit.id} 
                habit={habit} 
                onLog={(id) => setLoggingHabitId(id)}
              />
            ))}
          </div>
        ) : (
          <div className="py-32 text-center border-2 border-dashed border-slate-800 rounded-[3rem] bg-slate-800/10 max-w-2xl mx-auto">
            <div className="w-24 h-24 bg-slate-800 rounded-[2rem] flex items-center justify-center mx-auto mb-8 text-slate-700 shadow-inner">
              <Plus size={48} />
            </div>
            <h3 className="text-2xl font-bold mb-3">还没有任何习惯</h3>
            <p className="text-slate-500 mb-10 px-6 font-medium">添加你的第一个挑战，开始一段不凡的自律旅程。</p>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-900 px-10 py-5 rounded-[1.5rem] font-black transition-all shadow-xl shadow-emerald-500/20 active:scale-95 text-lg"
            >
              立即开始
            </button>
          </div>
        )}
      </section>

      {/* Floating Plus Button */}
      {habits.length > 0 && (
        <button
          onClick={() => setIsModalOpen(true)}
          className="fixed bottom-8 right-6 w-16 h-16 bg-emerald-500 text-white rounded-2xl shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center justify-center hover:bg-emerald-600 transition-all active:scale-90 z-40"
        >
          <Plus size={32} strokeWidth={3} />
        </button>
      )}

      {/* Log Form Overlay */}
      <AnimatePresence>
        {loggingHabitId && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setLoggingHabitId(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md" 
            />
            <div className="relative p-4 max-w-md mx-auto w-full">
              <LogForm 
                habitId={loggingHabitId} 
                onCancel={() => setLoggingHabitId(null)}
                onSuccess={() => {
                  setLoggingHabitId(null);
                  refresh();
                }}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      <CreateHabitModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSubmit={addHabit}
      />

      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
      />

      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={confirmLogout}
      />
    </main>
  );
}
