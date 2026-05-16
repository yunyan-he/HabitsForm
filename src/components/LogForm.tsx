'use client';

import { useState, useRef } from 'react';
import { Camera, Mic, X, Send, Square, Loader2, Music } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';

interface LogFormProps {
  habitId: string;
  onSuccess: () => void;
  onCancel: () => void;
  dateStr?: string;
}

export default function LogForm({ habitId, onSuccess, onCancel, dateStr }: LogFormProps) {
  const [content, setContent] = useState('');
  const [learnings, setLearnings] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // --- Audio Logic ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/m4a' });
        setAudioBlob(blob);
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error('无法启动录音:', err);
      alert('请授权麦克风权限');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    // 停止流
    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
  };

  // --- Upload & Submit ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const mediaUrls: string[] = [];

      // 1. Upload Images
      for (const file of images) {
        const path = `logs/${Date.now()}_${file.name}`;
        const { data, error } = await supabase.storage.from('habit-images').upload(path, file);
        if (error) throw error;
        mediaUrls.push(data.path);
      }

      // 2. Upload Audio
      if (audioBlob) {
        const path = `logs/${Date.now()}.m4a`;
        const { data, error } = await supabase.storage.from('habit-audio').upload(path, audioBlob);
        if (error) throw error;
        mediaUrls.push(data.path);
      }

      // 3. Save Log Entry
      const { data: { user } } = await supabase.auth.getUser();
      const payload: any = {
        habit_id: habitId,
        user_id: user?.id,
        content,
        learnings,
        media_urls: mediaUrls
      };

      if (dateStr) {
        payload.created_at = dateStr;
      }

      const { error: logError } = await supabase.from('logs').insert([payload]);

      if (logError) throw logError;

      onSuccess();
    } catch (err: any) {
      alert('打卡失败: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit} 
      className="space-y-6 bg-slate-900/80 backdrop-blur-xl p-6 rounded-3xl border border-slate-800"
    >
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold text-lg">
          {dateStr ? `补打卡 (${new Date(dateStr).toLocaleDateString()})` : '今日打卡记录'}
        </h3>
        <button type="button" onClick={onCancel} className="p-2 hover:bg-slate-800 rounded-full">
          <X size={20} />
        </button>
      </div>

      <div className="space-y-4">
        <textarea
          placeholder="现在的想法是..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full bg-slate-800 text-white border-none rounded-2xl p-4 min-h-[100px] outline-none focus:ring-2 focus:ring-emerald-500 placeholder:text-slate-500"
        />
        <textarea
          placeholder="今天学到了什么？"
          value={learnings}
          onChange={(e) => setLearnings(e.target.value)}
          className="w-full bg-slate-800 text-white border-none rounded-2xl p-4 min-h-[80px] outline-none focus:ring-2 focus:ring-sky-500 placeholder:text-slate-500"
        />
      </div>

      {/* Media Pickers */}
      <div className="flex gap-4">
        <label className="flex-1 flex flex-col items-center justify-center py-4 bg-slate-800 rounded-2xl border-2 border-dashed border-slate-700 hover:border-emerald-500 transition-colors cursor-pointer">
          <Camera size={24} className="mb-1 text-slate-400" />
          <span className="text-[10px] uppercase font-bold text-slate-500">拍照/图片</span>
          <input 
            type="file" 
            accept="image/*" 
            multiple 
            className="hidden" 
            onChange={(e) => setImages(Array.from(e.target.files || []))}
          />
        </label>

        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex-1 flex flex-col items-center justify-center py-4 rounded-2xl border-2 transition-all ${
            isRecording ? 'bg-red-500/20 border-red-500 animate-pulse' : 'bg-slate-800 border-dashed border-slate-700'
          }`}
        >
          {isRecording ? <Square size={24} className="text-red-500 mb-1" /> : <Mic size={24} className="text-slate-400 mb-1" />}
          <span className="text-[10px] uppercase font-bold text-slate-500">{isRecording ? '停止录音' : '按住录音'}</span>
        </button>
      </div>

      {/* Preview */}
      {(images.length > 0 || audioBlob) && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {images.map((file, i) => (
            <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
              <img src={URL.createObjectURL(file)} className="w-full h-full object-cover" />
              <button onClick={() => setImages(images.filter((_, idx) => idx !== i))} className="absolute top-0 right-0 bg-black/50 p-0.5"><X size={10} /></button>
            </div>
          ))}
          {audioBlob && (
            <div className="w-16 h-16 bg-sky-500/20 rounded-lg flex items-center justify-center relative flex-shrink-0">
              <Music className="text-sky-400" size={20} />
              <button onClick={() => setAudioBlob(null)} className="absolute top-0 right-0 bg-black/50 p-0.5"><X size={10} /></button>
            </div>
          )}
        </div>
      )}

      <button
        disabled={loading}
        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
      >
        {loading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
        提交本次记录
      </button>
    </motion.form>
  );
}
