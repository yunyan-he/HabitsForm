'use client';

import { useState, useEffect, useMemo } from 'react';
import HabitCard from '@/components/HabitCard';
import CreateHabitModal from '@/components/CreateHabitModal';
import { Plus, Loader2, UserCircle, Calendar, AlertCircle, Sparkles, LayoutGrid } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHabits } from '@/hooks/useHabits';
import { supabase } from '@/lib/supabase';
import NotificationBell from '@/components/NotificationBell';
import AuthModal from '@/components/AuthModal';
import LogForm from '@/components/LogForm';
import LogoutConfirmModal from '@/components/LogoutConfirmModal';
import { Habit } from '@/types';
import { cn } from '@/lib/utils';

export default function Home() {
  const { habits, loading, addHabit, updateHabit, logHabit, refresh } = useHabits();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [loggingHabitId, setLoggingHabitId] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (_event === 'SIGNED_IN') {
        setIsAuthModalOpen(false);
        refresh();
      }
    });

    return () => subscription.unsubscribe();
  }, [refresh]);

  const [activeTab, setActiveTab] = useState<'all' | 'today' | 'tomorrow' | 'rest'>('all');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (_event === 'SIGNED_IN') {
        setIsAuthModalOpen(false);
        refresh();
      }
    });

    return () => subscription.unsubscribe();
  }, [refresh]);

  const categorizedHabits = useMemo(() => {
    const now = Date.now();
    const dayMs = 1000 * 60 * 60 * 24;

    const today: Habit[] = [];
    const tomorrow: Habit[] = [];
    const rest: Habit[] = [];

    habits.forEach(habit => {
      const lastLogDate = new Date(habit.last_log_at);
      
      // 设置为当天的 00:00:00 进行比较
      const lastLogMidnight = new Date(lastLogDate.getFullYear(), lastLogDate.getMonth(), lastLogDate.getDate()).getTime();
      const nowMidnight = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()).getTime();
      
      const diffDays = Math.round((nowMidnight - lastLogMidnight) / dayMs);
      
      if (diffDays >= habit.max_interval) {
        today.push(habit);
      } else if (diffDays === habit.max_interval - 1) {
        tomorrow.push(habit);
      } else {
        rest.push(habit);
      }
    });

    return { all: habits, today, tomorrow, rest };
  }, [habits]);

  // 默认根据习惯状态自动切换到有数据的 Tab
  // 已根据用户需求禁用：默认始终显示“全部总览”
  /*
  useEffect(() => {
    if (!loading && habits.length > 0) {
      if (categorizedHabits.today.length > 0) setActiveTab('today');
      else if (categorizedHabits.tomorrow.length > 0) setActiveTab('tomorrow');
      else setActiveTab('rest');
    }
  }, [loading, habits.length, categorizedHabits.today.length, categorizedHabits.tomorrow.length]);
  */

  const handleLogout = async () => {
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = async () => {
    await supabase.auth.signOut();
    setIsLogoutModalOpen(false);
    refresh();
  };

  const handleEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingHabit(null);
  };

  const handleModalSubmit = async (data: any) => {
    if (editingHabit) {
      await updateHabit(editingHabit.id, data);
    } else {
      await addHabit(data);
    }
    handleModalClose();
  };

  const tabs = [
    { id: 'all', label: '全部总览', icon: LayoutGrid, color: 'text-sky-400', bg: 'bg-sky-400/10', count: habits.length },
    { id: 'today', label: '今日截止', icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', count: categorizedHabits.today.length },
    { id: 'tomorrow', label: '明日预告', icon: Calendar, color: 'text-amber-500', bg: 'bg-amber-500/10', count: categorizedHabits.tomorrow.length },
    { id: 'rest', label: '平稳进行', icon: Sparkles, color: 'text-emerald-500', bg: 'bg-emerald-500/10', count: categorizedHabits.rest.length },
  ] as const;

  return (
    <main className="max-w-[1600px] mx-auto min-h-screen pb-32">
      <header className="px-6 md:px-12 py-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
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

      {/* Tab Switcher */}
      {habits.length > 0 && !loading && (
        <div className="px-6 md:px-12 mb-10 overflow-x-auto no-scrollbar">
          <div className="flex p-1.5 bg-slate-800/50 backdrop-blur-xl rounded-[1.5rem] border border-slate-700/50 w-fit min-w-full md:min-w-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm font-black transition-all duration-300 flex-1 md:flex-none whitespace-nowrap",
                  activeTab === tab.id ? "text-white" : "text-slate-500 hover:text-slate-300"
                )}
              >
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-slate-700 rounded-2xl -z-10"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <tab.icon size={16} className={cn(activeTab === tab.id ? tab.color : "text-slate-600")} />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className={cn(
                    "px-1.5 py-0.5 rounded-md text-[10px] font-mono",
                    activeTab === tab.id ? tab.bg + " " + tab.color : "bg-slate-800 text-slate-600"
                  )}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <section className="px-6 md:px-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="animate-spin text-emerald-500" size={48} />
            <p className="text-slate-500 font-medium animate-pulse">正在唤醒你的意志力...</p>
          </div>
        ) : habits.length > 0 ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8"
            >
              {categorizedHabits[activeTab].length > 0 ? (
                categorizedHabits[activeTab].map((habit) => (
                  <HabitCard key={habit.id} habit={habit} onLog={setLoggingHabitId} onEdit={handleEdit} />
                ))
              ) : (
                <div className="col-span-full py-32 text-center border-2 border-dashed border-slate-800 rounded-[3rem] bg-slate-800/10">
                  <div className="w-20 h-20 bg-slate-800 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 text-slate-700">
                    <Sparkles size={32} />
                  </div>
                  <h3 className="text-xl font-bold mb-2">这里空空如也</h3>
                  <p className="text-slate-500 font-medium px-6">此板块下目前没有需要处理的习惯，去看看别的吧。</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="py-32 text-center border-2 border-dashed border-slate-800 rounded-[3rem] bg-slate-800/10 max-w-2xl mx-auto w-full">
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
        onClose={handleModalClose} 
        onSubmit={handleModalSubmit}
        initialData={editingHabit}
        mode={editingHabit ? 'edit' : 'create'}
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
