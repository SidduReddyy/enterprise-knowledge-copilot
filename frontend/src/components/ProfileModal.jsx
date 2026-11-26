import React from 'react';
import { createPortal } from 'react-dom';
import { X, User, Mail, Shield, Key, Layers, LogOut, CheckCircle2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';

export default function ProfileModal({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const { activeWorkspace } = useWorkspace();

  if (!isOpen || !user) return null;

  return createPortal(
    <div className="fixed inset-0 bg-cyber-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
      <div className="bg-cyber-900/90 rounded-2xl shadow-glass-lg w-full max-w-md overflow-hidden border border-white/[0.1] backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-violet-600 text-white flex items-center justify-center font-bold text-base shadow-neon-cyan">
              {user.full_name ? user.full_name[0].toUpperCase() : user.email[0].toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">{user.full_name || 'Enterprise User'}</h2>
              <p className="text-[11px] text-slate-400 font-mono">User Profile & Permissions</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* User Details */}
        <div className="p-6 space-y-4">
          <div className="bg-white/[0.03] rounded-xl p-4 border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Mail className="w-3.5 h-3.5 text-cyan-400" /> Email
              </span>
              <span className="font-semibold text-slate-200 font-mono text-[11px]">{user.email}</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Shield className="w-3.5 h-3.5 text-violet-400" /> Role
              </span>
              <span className="px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[9px] bg-violet-500/15 text-violet-300 border border-violet-500/30 font-mono">
                {user.role}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Layers className="w-3.5 h-3.5 text-blue-400" /> Active Workspace
              </span>
              <span className="font-semibold text-cyan-300 truncate max-w-[200px]">
                {activeWorkspace?.name || 'None'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Key className="w-3.5 h-3.5 text-emerald-400" /> Account ID
              </span>
              <span className="text-slate-400 font-mono text-[11px] truncate max-w-[180px]">
                {user.id}
              </span>
            </div>
          </div>

          <div className="p-3.5 bg-emerald-500/10 rounded-xl border border-emerald-500/25 text-xs text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-emerald-200">Enterprise Session Authenticated</p>
              <p className="text-[11px] text-emerald-400/80 mt-0.5 font-mono">
                JWT Bearer token valid & cryptographically verified.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between">
          <button
            onClick={() => {
              onClose();
              logout();
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 rounded-xl transition-all border border-rose-500/30"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white rounded-xl transition-colors border border-white/10"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
