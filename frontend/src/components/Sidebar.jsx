import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Files, 
  MessageSquareText, 
  Sparkles, 
  ShieldCheck,
  ChevronRight,
  Cpu,
  Layers,
  Activity,
  UserCheck
} from 'lucide-react';

export default function Sidebar() {
  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, badge: null },
    { name: 'Documents', path: '/documents', icon: Files, badge: 'Repository' },
    { name: 'AI Copilot', path: '/chat', icon: MessageSquareText, badge: 'LangGraph' },
  ];

  return (
    <aside className="w-64 bg-cyber-900/80 backdrop-blur-2xl text-slate-300 flex flex-col justify-between shrink-0 min-h-screen border-r border-white/[0.07] relative z-20">
      <div>
        {/* Brand Header */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-white/[0.07] relative overflow-hidden">
          {/* Subtle logo glow backdrop */}
          <div className="absolute -left-4 -top-4 w-20 h-20 bg-cyan-500/10 rounded-full blur-xl pointer-events-none" />
          
          <div className="relative group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center shadow-neon-cyan transition-transform duration-300 group-hover:scale-105">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-cyber-900 shadow-[0_0_8px_#10b981]" />
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-extrabold text-white text-base tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyan-300">
                Copilot AI
              </h1>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 tracking-wider">
                v2.0
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono tracking-tight flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Enterprise RAG Engine
            </p>
          </div>
        </div>

        {/* Section Label */}
        <div className="px-5 pt-5 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
            Platform Navigation
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 border ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-violet-500/15 border-cyan-500/40 text-cyan-200 shadow-[0_0_20px_rgba(6,182,212,0.15)] backdrop-blur-md'
                      : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] hover:border-white/[0.06]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-lg transition-colors ${
                        isActive 
                          ? 'bg-cyan-500/20 text-cyan-300' 
                          : 'bg-white/[0.03] text-slate-400 group-hover:text-cyan-400 group-hover:bg-cyan-500/10'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="tracking-wide">{item.name}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.badge && !isActive && (
                        <span className="text-[9px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.05]">
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isActive ? 'text-cyan-400 translate-x-0.5' : 'opacity-40 group-hover:opacity-80 group-hover:translate-x-0.5'
                      }`} />
                    </div>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Info / Telemetry HUD */}
      <div className="p-4 m-3 rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/[0.08] backdrop-blur-xl shadow-glass relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-violet-500/20 transition-all" />
        
        <div className="flex items-center justify-between text-xs mb-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-200 font-mono text-[11px]">
            <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span>RAG Mesh Online</span>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
        </div>

        <div className="space-y-1 text-[11px] font-mono text-slate-400">
          <div className="flex items-center justify-between">
            <span>Vector Index</span>
            <span className="text-cyan-300 font-semibold">pgvector 1536</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Faithfulness</span>
            <span className="text-emerald-400 font-semibold">93.0% RAGAS</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Orchestration</span>
            <span className="text-violet-400 font-semibold">LangGraph State</span>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-white/[0.07] flex items-center justify-between text-[10px] font-mono">
          <span className="text-slate-400">Architect</span>
          <span className="text-cyan-300 font-semibold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            Siddu Reddy
          </span>
        </div>
      </div>
    </aside>
  );
}
