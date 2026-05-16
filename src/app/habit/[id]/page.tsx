'use client';

import { useParams, useRouter } from 'next/navigation';
import { useHabits } from '@/hooks/useHabits';
import { ChevronLeft, Calendar, Trophy, Zap, MessageSquare, BookOpen, Clock, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import LogForm from '@/components/LogForm';
import { Log, Habit } from '@/types';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { supabase } from '@/lib/supabase';

export default function HabitDetails() {
  const { id } = useParams();
  const router = useRouter();
  const { habits, loading: habitsLoading, getLogs, refresh } = useHabits();
  const [logs, setLogs] = useState<Log[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMakeupMenu, setShowMakeupMenu] = useState(false);
  const [makeupDate, setMakeupDate] = useState<Date | null>(null);
  
  const habit = habits.find((h: Habit) => h.id === id);

  const handleDelete = async () => {
    if (!id || !window.confirm('确定要放弃这个习惯吗？所有的记录都将消失。')) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('habits').delete().eq('id', id);
      if (error) throw error;
      router.push('/');
      refresh();
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const loadLogs = async () => {
    if (id) {
      const data = await getLogs(id as string);
      setLogs(data);
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [id]);

  if (habitsLoading) return <div className="p-10 text-center text-slate-500">读取中...</div>;
  if (!habit) return <div className="p-10 text-center text-slate-500">习惯不存在</div>;

  const lastLogDate = new Date(habit.last_log_at);
  const diffDays = Math.floor((Date.now() - lastLogDate.getTime()) / (1000 * 60 * 60 * 24));
  const isUrgent = diffDays >= habit.max_interval;

  const missingDates: Date[] = [];
  if (!logsLoading) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 1; i <= 3; i++) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dateString = format(d, 'yyyy-MM-dd');
      
      const hasLog = logs.some((log: Log) => {
        const logDate = new Date(log.created_at);
        return format(logDate, 'yyyy-MM-dd') === dateString;
      });

      if (!hasLog) {
        missingDates.push(d);
      }
    }
  }

  return (
    <main className="min-h-screen bg-[#0F172A] pb-24">
      {/* Header */}
      <header className="p-6 flex items-center justify-between sticky top-0 bg-[#0F172A]/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
          <Link href="/" className="p-2 hover:bg-slate-800 rounded-full transition-colors">
            <ChevronLeft size={24} />
          </Link>
          <h1 className="text-xl font-bold">习惯详情</h1>
        </div>
        <button 
          onClick={handleDelete}
          disabled={deleting}
          className="p-2 hover:bg-red-500/10 text-slate-400 hover:text-red-500 rounded-full transition-all disabled:opacity-50"
        >
          <Trash2 size={20} />
        </button>
      </header>

      {/* Hero Card */}
      <section className="px-6 mb-8">
        <div className={`rounded-3xl p-8 border transition-all duration-500 ${isUrgent ? 'bg-red-500/10 border-red-500/50 shadow-[0_0_30px_rgba(239,68,68,0.1)]' : 'bg-slate-800/50 border-slate-700'}`}>
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-3xl font-black">{habit.name}</h2>
            {isUrgent && <div className="bg-red-500 text-white text-[10px] px-2 py-1 rounded-full font-bold animate-bounce">需打卡</div>}
          </div>
          
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center p-3 rounded-2xl bg-black/20">
              <Trophy className="text-amber-400 mb-1" size={18} />
              <span className="text-[9px] text-slate-500 uppercase font-bold">坚持</span>
              <span className="text-lg font-bold">{logs.length}次</span>
            </div>
            <div className="flex flex-col items-center p-3 rounded-2xl bg-black/20">
              <Calendar className="text-emerald-400 mb-1" size={18} />
              <span className="text-[9px] text-slate-500 uppercase font-bold">上限</span>
              <span className="text-lg font-bold">{habit.max_interval}d</span>
            </div>
            <div className="flex flex-col items-center p-3 rounded-2xl bg-black/20">
              <Zap className={`${isUrgent ? 'text-red-500' : 'text-sky-400'} mb-1`} size={18} />
              <span className="text-[9px] text-slate-500 uppercase font-bold">已停</span>
              <span className={`text-lg font-bold ${isUrgent ? 'text-red-500' : ''}`}>{diffDays}d</span>
            </div>
          </div>
        </div>
      </section>

      {/* Logs Section */}
      <section className="px-6 space-y-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3 relative">
            <h3 className="font-bold text-slate-500 uppercase tracking-widest text-[10px]">打卡纪实</h3>
            <button 
              onClick={() => setShowMakeupMenu(!showMakeupMenu)}
              className="text-[10px] bg-slate-800 hover:bg-slate-700 text-emerald-400 px-3 py-1 rounded-full transition-colors flex items-center gap-1"
            >
              <Calendar size={10} />
              补打卡
            </button>
            
            <AnimatePresence>
              {showMakeupMenu && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  className="absolute top-full left-0 mt-2 w-32 bg-slate-800 border border-slate-700 rounded-xl shadow-xl p-2 z-20"
                >
                  <div className="text-[10px] text-slate-400 font-bold px-2 pb-2 mb-1 border-b border-slate-700/50">
                    可补签日期 (近3天)
                  </div>
                  {missingDates.length > 0 ? (
                    missingDates.map(d => (
                      <button
                        key={d.getTime()}
                        onClick={() => {
                          setMakeupDate(d);
                          setShowMakeupMenu(false);
                          setShowLogForm(true);
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs hover:bg-slate-700 rounded-lg transition-colors text-slate-200"
                      >
                        {format(d, 'MM月dd日', { locale: zhCN })}
                      </button>
                    ))
                  ) : (
                     <div className="px-2 py-2 text-xs text-slate-500 text-center">近3天已全勤</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[10px] text-slate-600 font-bold">{logs.length} 次记录</span>
        </div>

        {logsLoading ? (
          <div className="py-10 text-center text-slate-500 text-xs">加载记录中...</div>
        ) : logs.length > 0 ? (
          <div className="space-y-4">
            {logs.map((log) => (
              <div key={log.id} className="bg-slate-800/30 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Clock size={12} />
                    <span className="text-[10px] font-bold">{format(new Date(log.created_at), 'yyyy/MM/dd HH:mm', { locale: zhCN })}</span>
                  </div>
                </div>
                {log.content && <p className="text-sm text-slate-200 mb-3 leading-relaxed">{log.content}</p>}
                {log.learnings && (
                  <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 mb-3">
                    <div className="flex items-center gap-1 text-emerald-500 mb-1">
                      <BookOpen size={12} />
                      <span className="text-[9px] font-black uppercase">今日心得</span>
                    </div>
                    <p className="text-xs text-emerald-100/70">{log.learnings}</p>
                  </div>
                )}
                {/* Media Placeholder */}
                {log.media_urls && log.media_urls.length > 0 && (
                  <div className="flex gap-2">
                    <div className="px-2 py-1 rounded bg-slate-700 text-[8px] text-slate-400 font-bold uppercase">
                      含有多媒体 ({log.media_urls.length})
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-3xl text-slate-600">
            <MessageSquare size={32} className="mb-2 opacity-20" />
            <p className="text-xs">勇敢迈出第一步，记录你的改变。</p>
          </div>
        )}
      </section>

      {/* Floating Log Button / Form Modal */}
      <AnimatePresence>
        {showLogForm ? (
          <div className="fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowLogForm(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md" 
            />
            <div className="relative p-4 max-w-md mx-auto w-full">
              <LogForm 
                habitId={habit.id} 
                dateStr={makeupDate ? makeupDate.toISOString() : undefined}
                onCancel={() => {
                  setShowLogForm(false);
                  setMakeupDate(null);
                }}
                onSuccess={() => {
                  setShowLogForm(false);
                  setMakeupDate(null);
                  loadLogs();
                  refresh();
                }}
              />
            </div>
          </div>
        ) : (
          <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-transparent">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowLogForm(true)}
              className={`w-full max-w-md mx-auto bg-emerald-500 text-white font-black py-4 rounded-2xl shadow-[0_0_30px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 transition-all ${isUrgent ? 'animate-pulse ring-4 ring-red-500/50 bg-red-500' : ''}`}
            >
              <Zap size={18} />
              {isUrgent ? '立即打卡自救' : '立即打卡记录'}
            </motion.button>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
