import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { LogOut, Layers, User, Plus, ChevronDown, Check } from 'lucide-react';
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
      addToast(`Switched to workspace: "${ws.name}"`, 'info');
    }
  };

  return (
    <>
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          {/* Workspace Selector */}
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-brand-600" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Workspace:</span>
            <div className="flex items-center gap-2">
              <select
                value={activeWorkspace?.id || ''}
                onChange={handleWorkspaceChange}
                className="text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-sm"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
                <option value="__create__">+ Create New Workspace...</option>
              </select>

              <button
                onClick={() => setCreateWsOpen(true)}
                title="Create Workspace"
                className="p-1.5 text-brand-600 hover:text-brand-700 hover:bg-brand-50 border border-brand-200 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">New</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* User Profile Pill */}
          <button
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-3 pl-3 pr-2 py-1 hover:bg-slate-100 rounded-xl transition-colors border border-transparent hover:border-slate-200"
          >
            <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm shadow-sm">
              {user?.full_name ? user.full_name[0].toUpperCase() : user?.email[0].toUpperCase()}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-semibold text-slate-800 leading-none">{user?.full_name || 'Enterprise User'}</p>
              <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider font-semibold text-[10px]">{user?.role || 'Member'}</p>
            </div>
          </button>

          {/* Logout Button */}
          <button
            onClick={() => {
              addToast('Signed out of session', 'info');
              logout();
            }}
            title="Sign Out"
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-100"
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
