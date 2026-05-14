'use client';

import { Habit } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useState, useEffect } from 'react';
import Link from 'next/link';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HabitCardProps {
  habit: Habit;
  onLog?: (id: string) => void;
}

export default function HabitCard({ habit, onLog }: HabitCardProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastLogDate = new Date(habit.last_log_at);
  const diffDays = Math.floor((Date.now() - lastLogDate.getTime()) / (1000 * 60 * 60 * 24));
  const isUrgent = diffDays >= habit.max_interval;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative"
    >
      <Link
        href={`/habit/${habit.id}`}
        className={cn(
          "block overflow-hidden rounded-2xl p-5 border transition-all duration-300",
          isUrgent 
            ? "bg-red-500/10 border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.2)]" 
            : "bg-slate-800/50 border-slate-700 hover:border-emerald-500/50 shadow-lg"
        )}
      >
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 suppressHydrationWarning className="text-xl font-bold mb-1 tracking-tight">
              {habit.name}
            </h3>
            <div className="flex items-center text-xs space-x-2 text-slate-400">
              <Clock size={12} />
              <span suppressHydrationWarning>
                上次打卡：{mounted ? formatDistanceToNow(lastLogDate, { addSuffix: true, locale: zhCN }) : '正在计算...'}
              </span>
            </div>
          </div>
          {isUrgent ? (
            <div className="flex items-center space-x-1 px-2 py-1 rounded-full bg-red-500 text-white text-[10px] font-bold animate-pulse">
              <AlertTriangle size={10} />
              <span>生死线</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
              <CheckCircle2 size={10} />
              <span>进行中</span>
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">目标周期</p>
            <p className="text-lg font-mono font-bold text-emerald-400">{habit.goal_days} 天</p>
          </div>
          
          <div
            className={cn(
              "px-6 py-2 rounded-xl font-bold transition-all active:scale-95 shadow-lg",
              isUrgent
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-emerald-500 text-white hover:bg-emerald-600"
            )}
          >
            查看详情
          </div>
        </div>
      </Link>

      {/* Decorative background glow */}
      <div 
        className={cn(
          "absolute -right-4 -bottom-4 w-24 h-24 blur-3xl opacity-20 rounded-full pointer-events-none",
          isUrgent ? "bg-red-500" : "bg-emerald-500"
        )} 
      />
    </motion.div>
  );
}
