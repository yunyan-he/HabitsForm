'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Target, Calendar, Bell, Plus, Trash2, Clock, Zap } from 'lucide-react';
import { Habit } from '@/types';

interface HabitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (habit: any) => Promise<any>;
  initialData?: Habit | null;
  mode?: 'create' | 'edit';
}

export default function HabitModal({ isOpen, onClose, onSubmit, initialData, mode = 'create' }: HabitModalProps) {
  const [name, setName] = useState('');
  const [goalDays, setGoalDays] = useState(21);
  const [maxInterval, setMaxInterval] = useState(1);
  const [reminderTimes, setReminderTimes] = useState<string[]>(['09:00']);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData && mode === 'edit') {
      setName(initialData.name);
      setGoalDays(initialData.goal_days);
      setMaxInterval(initialData.max_interval);
      setReminderTimes(initialData.reminder_times || ['09:00']);
    } else {
      setName('');
      setGoalDays(21);
      setMaxInterval(1);
      setReminderTimes(['09:00']);
    }
  }, [initialData, mode, isOpen]);

  const handleAddTime = () => {
    if (reminderTimes.length < 3) {
      setReminderTimes([...reminderTimes, '12:00']);
    }
  };

  const handleRemoveTime = (index: number) => {
    setReminderTimes(reminderTimes.filter((_, i) => i !== index));
  };

  const handleTimeChange = (index: number, value: string) => {
    const newTimes = [...reminderTimes];
    newTimes[index] = value;
    setReminderTimes(newTimes);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        name,
        goal_days: goalDays,
        max_interval: maxInterval,
        reminder_times: reminderTimes,
      });
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100]"
          />
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.9 }}
            className="fixed inset-x-4 bottom-8 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:top-1/2 md:-translate-y-1/2 md:w-[450px] md:h-fit bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 z-[101] shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex justify-between items-center mb-8">
              <div>
                <h2 className="text-2xl font-black tracking-tight">{mode === 'create' ? '新习惯' : '编辑习惯'}</h2>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">
                  {mode === 'create' ? '设定你的意志力挑战' : '优化你的自律规则'}
                </p>
              </div>
              <button onClick={onClose} className="p-3 hover:bg-slate-800 rounded-2xl transition-colors text-slate-400">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Target size={14} className="text-emerald-500" /> 习惯名称
                </label>
                <input
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：早起冥想"
                  className="w-full bg-slate-800/50 text-white border border-slate-700/50 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all outline-none placeholder:text-slate-600 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Calendar size={14} className="text-blue-500" /> 目标次数
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="1"
                      value={goalDays}
                      onChange={(e) => setGoalDays(parseInt(e.target.value))}
                      className="w-full bg-slate-800/50 text-white border border-slate-700/50 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none font-bold"
                    />
                    <span className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-600 text-[10px] font-black">次</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Zap size={14} className="text-amber-500" /> 间隔天数
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="1"
                      value={maxInterval}
                      onChange={(e) => setMaxInterval(parseInt(e.target.value))}
                      className="w-full bg-slate-800/50 text-white border border-slate-700/50 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 outline-none font-bold"
                    />
                    <span className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-600 text-xs font-black">EVERY</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Clock size={14} className="text-purple-500" /> 提醒时间点 (最多3个)
                  </label>
                  {reminderTimes.length < 3 && (
                    <button 
                      type="button" 
                      onClick={handleAddTime}
                      className="text-emerald-500 hover:text-emerald-400 p-1 transition-colors"
                    >
                      <Plus size={18} />
                    </button>
                  )}
                </div>
                <div className="space-y-3">
                  {reminderTimes.map((time, index) => (
                    <div key={index} className="flex gap-3 items-center group">
                      <div className="relative flex-1">
                        <input
                          type="time"
                          required
                          value={time}
                          onChange={(e) => handleTimeChange(index, e.target.value)}
                          className="w-full bg-slate-800/50 text-white border border-slate-700/50 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 outline-none font-bold"
                        />
                      </div>
                      {reminderTimes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTime(index)}
                          className="p-4 bg-red-500/10 text-red-500 rounded-2xl hover:bg-red-500/20 transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4">
                <button
                  disabled={loading}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-black py-5 rounded-2xl shadow-[0_20px_40px_rgba(16,185,129,0.2)] transition-all active:scale-[0.98] disabled:opacity-50 text-lg uppercase tracking-widest"
                >
                  {loading ? '处理中...' : (mode === 'create' ? '开启挑战' : '保存修改')}
                </button>
                {mode === 'edit' && (
                  <p className="text-center text-slate-600 text-[10px] mt-4 font-bold uppercase tracking-tighter">
                    修改习惯设置不会影响你的历史连击记录
                  </p>
                )}
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
