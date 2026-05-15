'use client';

import { Habit } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Clock, ArrowRight, Settings2, CalendarDays, History, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

interface HabitCardProps {
  habit: Habit;
  onLog?: (id: string) => void;
  onEdit?: (habit: Habit) => void;
}

export default function HabitCard({ habit, onLog, onEdit }: HabitCardProps) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastLogDate = new Date(habit.last_log_at);
  const lastLogMidnight = new Date(lastLogDate.getFullYear(), lastLogDate.getMonth(), lastLogDate.getDate()).getTime();
  const nowMidnight = new Date().setHours(0, 0, 0, 0);
  const diffDays = Math.round((nowMidnight - lastLogMidnight) / (1000 * 60 * 60 * 24));
  
  const isUrgent = diffDays >= habit.max_interval;
  const isDueTomorrow = diffDays === habit.max_interval - 1;
  const isLoggedToday = diffDays === 0 && (habit.logs_count || 0) > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      className="relative group"
    >
      <div className={cn(
        "relative overflow-hidden rounded-[2.5rem] p-7 border transition-all duration-500 backdrop-blur-xl flex flex-col h-full min-h-[220px]",
        isUrgent 
          ? "bg-red-500/10 border-red-500/30 shadow-[0_20px_50px_rgba(239,68,68,0.2)]" 
          : isDueTomorrow
            ? "bg-amber-500/5 border-amber-500/30 shadow-[0_20px_50px_rgba(245,158,11,0.1)]"
            : "bg-slate-800/40 border-slate-700/50 hover:border-emerald-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.3)]"
      )}>
        {/* Top Section */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex-1 min-w-0">
            <h3 suppressHydrationWarning className="text-2xl font-black mb-1.5 tracking-tight group-hover:text-emerald-400 transition-colors truncate">
              {habit.name}
            </h3>
            <div className="flex items-center text-[10px] font-black text-slate-500 space-x-2 uppercase tracking-wider">
              <Clock size={12} className={isUrgent ? "text-red-400" : "text-slate-600"} />
              <span suppressHydrationWarning className={isUrgent ? "text-red-400" : ""}>
                {mounted ? formatDistanceToNow(lastLogDate, { addSuffix: true, locale: zhCN }) : '...'}
              </span>
            </div>
          </div>
          
          <div className="flex gap-2 ml-4">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.(habit);
              }}
              className="w-11 h-11 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-500 hover:text-white hover:border-slate-500 transition-all active:scale-90"
              title="编辑习惯"
            >
              <Settings2 size={18} />
            </button>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/habit/${habit.id}`);
              }}
              className="w-11 h-11 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all active:scale-90"
              title="查看记录"
            >
              <History size={18} />
            </button>
          </div>
        </div>

        {/* Info Grid */}
        <div className="mt-auto grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-900/40 rounded-2xl p-3 border border-slate-700/30">
            <p className="text-[9px] text-slate-600 uppercase font-black tracking-widest mb-1 flex items-center gap-1">
              <CalendarDays size={10} /> 最大间隔
            </p>
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-black font-mono text-white">{habit.max_interval}</span>
              <span className="text-slate-600 font-black">/</span>
              <span className={cn("text-lg font-black font-mono", isUrgent ? "text-red-500" : "text-slate-400")}>{diffDays}</span>
            </div>
          </div>
          <div className={cn(
            "rounded-2xl p-3 border",
            isUrgent ? "bg-red-500/10 border-red-500/20" : "bg-slate-900/40 border-slate-700/30"
          )}>
            <p className="text-[9px] text-slate-600 uppercase font-black tracking-widest mb-1">
              已坚持
            </p>
            <div className="flex items-baseline gap-1">
              <span className={cn("text-lg font-black font-mono", isUrgent ? "text-red-500" : "text-emerald-400")}>
                {habit.logs_count || 0}
              </span>
              <span className="text-[9px] font-bold text-slate-500 italic">次</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (!isLoggedToday) onLog?.(habit.id);
          }}
          disabled={isLoggedToday}
          className={cn(
            "w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition-all",
            isLoggedToday
              ? "bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-80"
              : isUrgent 
                ? "bg-red-500 text-white shadow-[0_10px_30px_rgba(239,68,68,0.4)] hover:scale-[1.02] active:scale-95" 
                : isDueTomorrow
                  ? "bg-amber-500 text-slate-900 shadow-[0_10px_30px_rgba(245,158,11,0.3)] hover:scale-[1.02] active:scale-95"
                  : "bg-emerald-500 text-slate-900 shadow-[0_10px_30px_rgba(16,185,129,0.3)] hover:scale-[1.02] active:scale-95"
          )}
        >
          {isLoggedToday ? (
            <>
              <CheckCircle2 size={16} />
              <span>今日已打卡</span>
            </>
          ) : (
            <>
              <span>{isUrgent ? "自救时间" : isDueTomorrow ? "提前行动" : "开始打卡"}</span>
              <ArrowRight size={16} strokeWidth={4} />
            </>
          )}
        </button>

        {/* Subtle Background Glow */}
        <div className={cn(
          "absolute -right-16 -bottom-16 w-48 h-48 blur-[80px] opacity-20 rounded-full pointer-events-none transition-all duration-1000",
          isUrgent ? "bg-red-600" : isDueTomorrow ? "bg-amber-600" : "bg-emerald-600"
        )} />
      </div>
    </motion.div>
  );
}
