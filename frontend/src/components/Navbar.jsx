import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { LogOut, Layers, User, Plus, ChevronDown, Sparkles, Shield } from 'lucide-react';
import ProfileModal from './ProfileModal';
import CreateWorkspaceModal from './CreateWorkspaceModal';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { workspaces, activeWorkspace, selectWorkspace } = useWorkspace();
  const { addToast } = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);

  const handleWorkspaceChange = (e) => {
    const wsId = e.target.value;
    if (wsId === '__create__') {
      setCreateWsOpen(true);
      return;
    }
    const ws = workspaces.find((w) => w.id === wsId);
    if (ws) {
      selectWorkspace(ws);
      addToast(`Switched active workspace to "${ws.name}"`, 'info');
    }
  };

  return (
    <>
      <header className="h-16 bg-cyber-900/60 backdrop-blur-2xl border-b border-white/[0.07] px-6 flex items-center justify-between sticky top-0 z-30 shadow-glass">
        {/* Workspace Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 p-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-md">
            <div className="p-1 rounded-lg bg-cyan-500/15 text-cyan-400">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono hidden sm:inline">
              Workspace
            </span>

            <div className="flex items-center gap-2">
              <select
                value={activeWorkspace?.id || ''}
                onChange={handleWorkspaceChange}
                className="text-xs font-semibold text-slate-100 bg-cyber-950/80 hover:bg-cyber-950 border border-white/10 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer transition-colors shadow-inner font-mono"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id} className="bg-cyber-900 text-slate-100">
                    {ws.name}
                  </option>
                ))}
                <option value="__create__" className="bg-cyber-900 text-cyan-300 font-semibold">
                  + Create New Workspace...
                </option>
              </select>

              <button
                onClick={() => setCreateWsOpen(true)}
                title="Create Workspace"
                className="p-1.5 px-2 text-cyan-300 hover:text-white bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all shadow-[0_0_12px_rgba(6,182,212,0.15)]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">New</span>
              </button>
            </div>
          </div>
        </div>

        {/* User Pill & Session Controls */}
        <div className="flex items-center gap-3">
          {/* User Profile Pill */}
          <button
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-3 pl-3 pr-2.5 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] hover:border-cyan-500/30 transition-all duration-200 group shadow-glass"
          >
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-violet-600 text-white flex items-center justify-center font-bold text-xs shadow-neon-cyan">
                {user?.full_name ? user.full_name[0].toUpperCase() : user?.email[0].toUpperCase()}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-cyber-900 shadow-[0_0_6px_#10b981]" />
            </div>

            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 transition-colors leading-none truncate max-w-[140px]">
                {user?.full_name || 'Enterprise User'}
              </p>
              <div className="flex items-center gap-1 mt-1">
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1 py-0.2 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                  {user?.role || 'Member'}
                </span>
              </div>
            </div>
          </button>

          {/* Logout Button */}
          <button
            onClick={() => {
              addToast('Signed out of enterprise session', 'info');
              logout();
            }}
            title="Sign Out"
            className="p-2 text-slate-400 hover:text-rose-400 bg-white/[0.03] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 rounded-xl transition-all shadow-glass"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Profile Modal */}
      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />

      {/* Create Workspace Modal */}
      <CreateWorkspaceModal isOpen={createWsOpen} onClose={() => setCreateWsOpen(false)} />
    </>
  );
}
