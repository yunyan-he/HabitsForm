'use client';

import { useState } from 'react';
import HabitCard from '@/components/HabitCard';
import CreateHabitModal from '@/components/CreateHabitModal';
import { Plus, Loader2, LogIn } from 'lucide-react';
import { motion } from 'framer-motion';
import { useHabits } from '@/hooks/useHabits';
import { supabase } from '@/lib/supabase';
import NotificationBell from '@/components/NotificationBell';

export default function Home() {
  const { habits, loading, addHabit, logHabit, refresh } = useHabits();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleLogin = async () => {
    // 简单的登录引导，实际项目中你可以替换为完整的 Auth 逻辑
    const email = window.prompt('请输入邮箱以登录/注册：');
    if (email) {
      const { error } = await supabase.auth.signInWithOtp({ email });
      if (error) alert(error.message);
      else alert('查收邮件以完成登录！');
    }
  };

  return (
    <main className="p-6 pb-24 min-h-screen">
      <header className="mb-10 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black tracking-tighter mb-1">
            HABITS<span className="text-emerald-500">FORM</span>
          </h1>
          <p className="text-slate-500 text-sm font-medium">
            坚持很难，但如果你够狠，就不难。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <button 
            onClick={handleLogin}
            className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden hover:border-emerald-500 transition-colors"
          >
            <LogIn size={20} className="text-slate-400" />
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Loader2 className="animate-spin mb-4" size={32} />
          <p>载入你的意志力...</p>
        </div>
      ) : habits.length > 0 ? (
        <section className="grid gap-4">
          {habits.map((habit) => (
            <HabitCard 
              key={habit.id} 
              habit={habit} 
              onLog={(id) => logHabit(id, { content: '打卡！' })} 
            />
          ))}
        </section>
      ) : (
        <div className="text-center py-20 border-2 border-dashed border-slate-800 rounded-3xl">
          <p className="text-slate-500 mb-4">还没有习惯？现在就开始。</p>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="text-emerald-500 font-bold hover:underline"
          >
            + 创建第一个习惯
          </button>
        </div>
      )}

      {/* Floating Action Button */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsModalOpen(true)}
        className="fixed bottom-8 left-1/2 -translate-x-1/2 w-14 h-14 bg-emerald-500 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.4)] text-white z-50"
      >
        <Plus size={32} strokeWidth={3} />
      </motion.button>

      <CreateHabitModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSubmit={addHabit}
      />
    </main>
  );
}
