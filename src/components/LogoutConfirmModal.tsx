'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function LogoutConfirmModal({ isOpen, onClose, onConfirm }: LogoutConfirmModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-slate-900 border border-slate-800 w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
          >
            {/* Warning Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-red-500/10 blur-[80px]" />
            
            <div className="relative">
              <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mb-6">
                <AlertTriangle size={32} />
              </div>
              
              <h3 className="text-2xl font-black mb-3">意志力断档预警</h3>
              <p className="text-slate-400 text-sm leading-relaxed mb-8">
                退出登录后，系统将无法通过 <span className="text-red-400 font-bold italic">BOMBER</span> 协议向你发送习惯提醒。你确定要暂时离开吗？
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={onClose}
                  className="py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 font-bold transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={onConfirm}
                  className="py-4 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-black flex items-center justify-center gap-2 shadow-lg shadow-red-500/20 transition-all active:scale-95"
                >
                  <LogOut size={18} />
                  确认退出
                </button>
              </div>
            </div>

            <button 
              onClick={onClose}
              className="absolute top-6 right-6 text-slate-500 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
