'use client';

import { Habit } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Clock, Zap, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HabitCardProps {
  habit: Habit;
  onLog?: (id: string) => void;
}

export default function HabitCard({ habit, onLog }: HabitCardProps) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const [longPressTimer, setLongPressTimer] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastLogDate = new Date(habit.last_log_at);
  const diffDays = Math.floor((Date.now() - lastLogDate.getTime()) / (1000 * 60 * 60 * 24));
  const isUrgent = diffDays >= habit.max_interval;

  const handleLongPressStart = () => {
    const timer = setTimeout(() => {
      router.push(`/habit/${habit.id}`);
    }, 600);
    setLongPressTimer(timer);
  };

  const handleLongPressEnd = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.98 }}
      onMouseDown={handleLongPressStart}
      onMouseUp={handleLongPressEnd}
      onTouchStart={handleLongPressStart}
      onTouchEnd={handleLongPressEnd}
      onClick={() => onLog?.(habit.id)}
      className="relative group cursor-pointer"
    >
      <div className={cn(
        "relative overflow-hidden rounded-[2rem] p-6 border transition-all duration-500 backdrop-blur-xl",
        isUrgent 
          ? "bg-red-500/5 border-red-500/30 shadow-[0_20px_50px_rgba(239,68,68,0.15)]" 
          : "bg-slate-800/40 border-slate-700/50 hover:border-emerald-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.3)]"
      )}>
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div className="max-w-[75%]">
            <h3 suppressHydrationWarning className="text-xl font-black mb-1 tracking-tight group-hover:text-emerald-400 transition-colors">
              {habit.name}
            </h3>
            <div className="flex items-center text-[10px] font-bold text-slate-500 space-x-1.5">
              <Clock size={12} className="text-slate-600" />
              <span suppressHydrationWarning>
                {mounted ? formatDistanceToNow(lastLogDate, { addSuffix: true, locale: zhCN }) : '...'}
              </span>
            </div>
          </div>
          
          <Link 
            href={`/habit/${habit.id}`}
            onClick={(e) => e.stopPropagation()}
            className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all active:scale-90"
          >
            <Zap size={18} />
          </Link>
        </div>

        {/* Stats & Action Area */}
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="space-y-0.5">
              <p className="text-[9px] text-slate-600 uppercase font-black tracking-widest">目标</p>
              <div className="flex items-baseline gap-0.5">
                <span className="text-xl font-black font-mono text-white">{habit.goal_days}</span>
                <span className="text-[9px] font-bold text-slate-500 italic">D</span>
              </div>
            </div>
            <div className="w-[1px] h-6 bg-slate-700/50" />
            <div className="space-y-0.5">
              <p className="text-[9px] text-slate-600 uppercase font-black tracking-widest">已停</p>
              <div className="flex items-baseline gap-0.5">
                <span className={cn("text-xl font-black font-mono", isUrgent ? "text-red-500" : "text-emerald-400")}>
                  {diffDays}
                </span>
                <span className="text-[9px] font-bold text-slate-500 italic">D</span>
              </div>
            </div>
          </div>

          <div className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all shrink-0 whitespace-nowrap group-hover:scale-105 active:scale-95",
            isUrgent 
              ? "bg-red-500 text-white shadow-[0_10px_25px_rgba(239,68,68,0.3)]" 
              : "bg-emerald-500 text-slate-900 shadow-[0_10px_25px_rgba(16,185,129,0.2)]"
          )}>
            <span>{isUrgent ? "自救" : "打卡"}</span>
            <ArrowRight size={14} strokeWidth={4} />
          </div>
        </div>

        {/* Subtle Glow */}
        <div className={cn(
          "absolute -right-10 -bottom-10 w-32 h-32 blur-[60px] opacity-10 rounded-full pointer-events-none transition-all duration-1000",
          isUrgent ? "bg-red-500" : "bg-emerald-500"
        )} />
      </div>
    </motion.div>
  );
}
