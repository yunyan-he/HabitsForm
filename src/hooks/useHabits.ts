'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Habit } from '@/types';

export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHabits = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('habits')
        .select('*, logs(count)')
        .order('last_log_at', { ascending: true });

      if (error) throw error;
      
      const habitsWithCount = (data || []).map((habit: any) => ({
        ...habit,
        logs_count: habit.logs?.[0]?.count || 0
      }));
      
      setHabits(habitsWithCount);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const addHabit = useCallback(async (habit: Omit<Habit, 'id' | 'user_id' | 'created_at' | 'last_log_at'>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .from('habits')
        .insert([{ ...habit, user_id: user.id }])
        .select()
        .single();

      if (error) throw error;
      setHabits(prev => [data, ...prev]);
      return data;
    } catch (e: any) {
      setError(e.message);
      throw e;
    }
  }, []);

  const updateHabit = useCallback(async (id: string, updates: Partial<Omit<Habit, 'id' | 'user_id' | 'created_at'>>) => {
    try {
      const { data, error } = await supabase
        .from('habits')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      setHabits(prev => prev.map(h => h.id === id ? data : h));
      return data;
    } catch (e: any) {
      setError(e.message);
      throw e;
    }
  }, []);

  const deleteHabit = useCallback(async (id: string) => {
    try {
      const { error } = await supabase
        .from('habits')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setHabits(prev => prev.filter(h => h.id !== id));
    } catch (e: any) {
      setError(e.message);
      throw e;
    }
  }, []);

  const logHabit = useCallback(async (habitId: string, logData: { content?: string, learnings?: string, media_urls?: string[] }) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      // 1. 获取习惯当前状态以检查是否逾期
      const { data: habit } = await supabase
        .from('habits')
        .select('*')
        .eq('id', habitId)
        .single();

      if (habit) {
        const lastLogDate = new Date(habit.last_log_at);
        const lastLogMidnight = new Date(lastLogDate.getFullYear(), lastLogDate.getMonth(), lastLogDate.getDate()).getTime();
        const nowMidnight = new Date().setHours(0, 0, 0, 0);
        const diffDays = Math.round((nowMidnight - lastLogMidnight) / (1000 * 60 * 60 * 24));

        if (diffDays > habit.max_interval) {
          const overdueDays = diffDays - habit.max_interval;
          const interruptionMsg = `⚠️ 检测到中断：从 ${lastLogDate.toLocaleDateString()} 到 ${new Date().toLocaleDateString()}，共中断 ${overdueDays} 天。此次打卡将重启习惯。`;
          logData.content = logData.content 
            ? `${interruptionMsg}\n\n${logData.content}`
            : interruptionMsg;
        }
      }

      // 2. Create Log
      const { error: logError } = await supabase
        .from('logs')
        .insert([{ 
          habit_id: habitId, 
          user_id: user.id,
          ...logData 
        }]);

      if (logError) throw logError;

      // Note: The database trigger will automatically update habits.last_log_at
      // We just need to refresh the local state
      await fetchHabits();
    } catch (e: any) {
      setError(e.message);
      throw e;
    }
  }, [fetchHabits]);

  const getLogs = useCallback(async (habitId: string) => {
    try {
      const { data, error } = await supabase
        .from('logs')
        .select('*')
        .eq('habit_id', habitId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    } catch (e: any) {
      setError(e.message);
      return [];
    }
  }, []);

  useEffect(() => {
    fetchHabits();
  }, [fetchHabits]);

  return {
    habits,
    loading,
    error,
    refresh: fetchHabits,
    addHabit,
    updateHabit,
    deleteHabit,
    logHabit,
    getLogs
  };
}
