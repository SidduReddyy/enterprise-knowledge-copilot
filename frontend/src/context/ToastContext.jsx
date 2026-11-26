import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X, Sparkles } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = `${Date.now()}-${Math.random()}`;
    const newToast = { id, message, type };
    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {/* Toast container floating on top right with futuristic glass style */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => {
          let borderGlow = 'border-cyan-500/30 bg-cyber-900/90 text-slate-200 shadow-neon-cyan';
          let Icon = Info;
          let iconColor = 'text-cyan-400';
          let badgeText = 'SYSTEM INFO';
          let badgeBg = 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30';

          if (toast.type === 'success') {
            borderGlow = 'border-emerald-500/30 bg-cyber-900/90 text-slate-100 shadow-neon-emerald';
            Icon = CheckCircle2;
            iconColor = 'text-emerald-400';
            badgeText = 'SUCCESS';
            badgeBg = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30';
          } else if (toast.type === 'error') {
            borderGlow = 'border-rose-500/30 bg-cyber-900/90 text-slate-100 shadow-[0_0_20px_rgba(244,63,94,0.25)]';
            Icon = AlertCircle;
            iconColor = 'text-rose-400';
            badgeText = 'ALERT';
            badgeBg = 'bg-rose-500/10 text-rose-400 border border-rose-500/30';
          } else if (toast.type === 'warning') {
            borderGlow = 'border-amber-500/30 bg-cyber-900/90 text-slate-100 shadow-[0_0_20px_rgba(245,158,11,0.25)]';
            Icon = AlertTriangle;
            iconColor = 'text-amber-400';
            badgeText = 'WARNING';
            badgeBg = 'bg-amber-500/10 text-amber-400 border border-amber-500/30';
          }

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border backdrop-blur-xl shadow-glass transition-all transform animate-in slide-in-from-top-3 duration-250 ${borderGlow}`}
            >
              <div className="p-1 rounded-lg bg-white/5 border border-white/10 shrink-0 mt-0.5">
                <Icon className={`w-4 h-4 ${iconColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <span className={`inline-block text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded-full mb-1 ${badgeBg}`}>
                  {badgeText}
                </span>
                <div className="text-xs font-medium leading-relaxed text-slate-200">{toast.message}</div>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return { addToast: () => {}, removeToast: () => {} };
  }
  return context;
};
