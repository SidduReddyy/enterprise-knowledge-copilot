import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { motion } from 'framer-motion';
import { 
  Files, 
  Layers, 
  MessageSquare, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ArrowUpRight,
  Plus,
  ShieldCheck,
  Cpu,
  Database,
  Search,
  Sparkles,
  ExternalLink,
  ChevronRight,
  HardDrive,
  Users,
  BarChart3,
  Activity,
  Zap,
  Radio
} from 'lucide-react';

export default function DashboardPage() {
  const { activeWorkspace } = useWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [adminStats, setAdminStats] = useState(null);
  const [recentDocs, setRecentDocs] = useState([]);
  const [recentConvs, setRecentConvs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeWorkspace) {
      setLoading(true);
      const requests = [
        api.get(`/dashboard/stats?workspace_id=${activeWorkspace.id}`),
        api.get(`/documents?workspace_id=${activeWorkspace.id}&limit=5`),
        api.get(`/chat/conversations?workspace_id=${activeWorkspace.id}&limit=5`),
      ];

      if (user?.role === 'admin') {
        requests.push(api.get('/dashboard/admin'));
      }

      Promise.all(requests)
        .then(([statsRes, docsRes, convsRes, adminRes]) => {
          setStats(statsRes.data);
          setRecentDocs(docsRes.data.documents || []);
          setRecentConvs(convsRes.data.conversations || []);
          if (adminRes) {
            setAdminStats(adminRes.data);
          }
        })
        .catch((err) => console.error('Dashboard telemetry error:', err))
        .finally(() => setLoading(false));
    }
  }, [activeWorkspace, user]);

  if (!activeWorkspace) {
    return (
      <div className="p-12 text-center text-slate-400 font-mono">
        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 text-cyan-400">
          <Layers className="w-6 h-6 animate-pulse" />
        </div>
        Please select or create an enterprise workspace to view telemetry.
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Documents',
      value: stats?.total_documents ?? 0,
      sub: `${stats?.processed_documents ?? 0} indexed & query-ready`,
      icon: Files,
      color: 'text-cyan-400',
      gradient: 'from-cyan-500/20 to-blue-500/5',
      borderGlow: 'hover:border-cyan-500/40 hover:shadow-neon-cyan',
      glowIcon: 'shadow-[0_0_15px_rgba(6,182,212,0.3)]',
    },
    {
      title: 'Vector Chunks',
      value: stats?.total_chunks ?? 0,
      sub: 'pgvector 1536-dim partitions',
      icon: Layers,
      color: 'text-violet-400',
      gradient: 'from-violet-500/20 to-purple-500/5',
      borderGlow: 'hover:border-violet-500/40 hover:shadow-neon-violet',
      glowIcon: 'shadow-[0_0_15px_rgba(139,92,246,0.3)]',
    },
    {
      title: 'Copilot Sessions',
      value: stats?.total_conversations ?? 0,
      sub: 'Active conversational threads',
      icon: MessageSquare,
      color: 'text-blue-400',
      gradient: 'from-blue-500/20 to-indigo-500/5',
      borderGlow: 'hover:border-blue-500/40 hover:shadow-neon-blue',
      glowIcon: 'shadow-[0_0_15px_rgba(59,130,246,0.3)]',
    },
    {
      title: 'System Health',
      value: stats?.failed_documents ? `${stats.failed_documents} Ingestion Alert` : '100% Operational',
      sub: stats?.failed_documents ? 'Review failed ingestions' : 'Zero ingestion faults',
      icon: stats?.failed_documents ? AlertCircle : CheckCircle2,
      color: stats?.failed_documents ? 'text-amber-400' : 'text-emerald-400',
      gradient: stats?.failed_documents ? 'from-amber-500/20 to-orange-500/5' : 'from-emerald-500/20 to-teal-500/5',
      borderGlow: stats?.failed_documents ? 'hover:border-amber-500/40' : 'hover:border-emerald-500/40 hover:shadow-neon-emerald',
      glowIcon: stats?.failed_documents ? 'shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'shadow-[0_0_15px_rgba(16,185,129,0.3)]',
    },
  ];

  const getFormatBadgeColor = (ext) => {
    switch (ext?.toLowerCase()) {
      case 'pdf':
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case 'docx':
      case 'doc':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'txt':
        return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
      case 'md':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      default:
        return 'text-slate-400 bg-white/5 border-white/10';
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-8 max-w-7xl mx-auto space-y-8 relative z-10"
    >
      {/* Futuristic Hero Section */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-2">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 shadow-[0_0_12px_rgba(6,182,212,0.2)]">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
              Active Workspace
            </span>
            <span className="text-slate-500 text-xs font-mono">&bull;</span>
            <span className="text-slate-400 text-xs font-mono">Tenant ID: {activeWorkspace.id.slice(0, 8)}...</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyan-300">
              {activeWorkspace.name}
            </span>
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1.5 max-w-2xl leading-relaxed">
            {activeWorkspace.description || 'Enterprise document intelligence hub with multi-tenant cryptographic partitioning, hybrid search, and LangGraph conversational agents.'}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 hover:text-white border border-white/[0.08] hover:border-cyan-500/30 text-xs font-semibold shadow-glass transition-all duration-200 group"
          >
            <Plus className="w-4 h-4 text-cyan-400 group-hover:rotate-90 transition-transform duration-200" />
            <span>Upload Documents</span>
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white text-xs font-semibold shadow-neon-cyan transition-all duration-200 hover:shadow-[0_0_25px_rgba(6,182,212,0.4)]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Open AI Copilot</span>
          </Link>
        </div>
      </div>

      {/* Top 3D-Inspired Telemetry Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={idx}
              whileHover={{ y: -4, scale: 1.01 }}
              transition={{ duration: 0.2 }}
              className={`relative rounded-2xl p-6 bg-gradient-to-b ${card.gradient} bg-cyber-900/80 border border-white/[0.08] backdrop-blur-xl shadow-glass ${card.borderGlow} transition-all duration-300 overflow-hidden group`}
            >
              {/* Subtle top light highlight */}
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] ${card.glowIcon}`}>
                  <Icon className={`w-5 h-5 ${card.color}`} />
                </div>
              </div>

              <div className="mt-4">
                <span className="text-3xl font-extrabold text-white tracking-tight font-mono">
                  {loading ? (
                    <span className="inline-block w-8 h-8 rounded-lg bg-white/5 animate-pulse" />
                  ) : (
                    card.value
                  )}
                </span>
                <p className="text-[11px] text-slate-400 mt-1 font-mono">{card.sub}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Futuristic RAG Infrastructure & Engine Status Card */}
      <div className="relative rounded-2xl p-6 bg-gradient-to-r from-cyber-900 via-cyber-850 to-cyber-900 border border-cyan-500/30 backdrop-blur-xl shadow-glass-lg overflow-hidden group">
        {/* Glow corner */}
        <div className="absolute -top-10 -right-10 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08] relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-violet-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300 shadow-neon-cyan">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-white tracking-tight">LangGraph Hybrid RAG Engine</h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Stateful
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Cyclical agentic retrieval, query rewriting, relevance grading, and citation verification.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Production Deployed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-4 text-xs font-mono relative z-10">
          <div className="bg-white/[0.03] hover:bg-white/[0.05] rounded-xl p-3.5 border border-white/[0.07] transition-colors">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1 text-[11px]">
              <Database className="w-3.5 h-3.5 text-cyan-400" /> Vector Database
            </p>
            <p className="font-semibold text-slate-200">PostgreSQL 16 + pgvector</p>
          </div>
          <div className="bg-white/[0.03] hover:bg-white/[0.05] rounded-xl p-3.5 border border-white/[0.07] transition-colors">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1 text-[11px]">
              <Cpu className="w-3.5 h-3.5 text-violet-400" /> Embeddings
            </p>
            <p className="font-semibold text-slate-200">text-embedding-3-small (1536-d)</p>
          </div>
          <div className="bg-white/[0.03] hover:bg-white/[0.05] rounded-xl p-3.5 border border-white/[0.07] transition-colors">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1 text-[11px]">
              <Search className="w-3.5 h-3.5 text-blue-400" /> Retrieval Mode
            </p>
            <p className="font-semibold text-slate-200">Hybrid: Dense Cosine + Sparse RRF</p>
          </div>
          <div className="bg-white/[0.03] hover:bg-white/[0.05] rounded-xl p-3.5 border border-white/[0.07] transition-colors">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1 text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Guardrails
            </p>
            <p className="font-semibold text-slate-200">Citation Grounding & Strict Refusal</p>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Recent Documents & Recent Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Ingested Documents */}
        <div className="rounded-2xl bg-cyber-900/80 border border-white/[0.08] backdrop-blur-xl shadow-glass p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  <Files className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm tracking-tight">Recent Ingested Documents</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Workspace document repository</p>
                </div>
              </div>
              <Link
                to="/documents"
                className="text-xs font-mono font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {recentDocs.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs font-mono">
                  No documents in this workspace yet. Upload documents to index.
                </div>
              ) : (
                recentDocs.map((doc) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between text-xs hover:bg-white/[0.02] px-2 rounded-xl transition-colors">
                    <div className="flex items-center gap-3 truncate max-w-xs">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold uppercase text-[10px] shrink-0 border ${getFormatBadgeColor(doc.file_type)}`}>
                        {doc.file_type}
                      </span>
                      <div className="truncate">
                        <p className="font-semibold text-slate-200 truncate" title={doc.filename}>
                          {doc.filename}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {doc.chunk_count} chunks &bull; {(doc.file_size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                        doc.status === 'COMPLETED'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : doc.status === 'PROCESSING'
                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 animate-pulse'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to="/documents"
            className="mt-4 pt-3 border-t border-white/[0.06] text-xs font-mono font-semibold text-slate-400 hover:text-cyan-300 flex items-center justify-center gap-1.5 transition-colors"
          >
            Manage Enterprise Repository <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Recent Copilot Threads */}
        <div className="rounded-2xl bg-cyber-900/80 border border-white/[0.08] backdrop-blur-xl shadow-glass p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-violet-500/10 text-violet-400 border border-violet-500/20">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm tracking-tight">Recent Copilot Threads</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Saved conversation sessions</p>
                </div>
              </div>
              <Link
                to="/chat"
                className="text-xs font-mono font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
              >
                Open chat <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {recentConvs.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs font-mono">
                  No conversation threads yet. Start asking questions in AI Copilot!
                </div>
              ) : (
                recentConvs.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => navigate('/chat')}
                    className="py-3 flex items-center justify-between text-xs hover:bg-white/[0.03] cursor-pointer rounded-xl px-2 transition-colors group"
                  >
                    <div className="truncate max-w-xs">
                      <p className="font-semibold text-slate-200 group-hover:text-cyan-300 transition-colors truncate">
                        {conv.title}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {new Date(conv.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to="/chat"
            className="mt-4 pt-3 border-t border-white/[0.06] text-xs font-mono font-semibold text-slate-400 hover:text-violet-300 flex items-center justify-center gap-1.5 transition-colors"
          >
            Start New Question Thread <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Admin Processing Statistics Section */}
      {user?.role === 'admin' && adminStats && (
        <div className="rounded-2xl bg-cyber-900/80 border border-white/[0.08] backdrop-blur-xl shadow-glass p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-white/[0.06] gap-2">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-400 border border-amber-500/25 rounded-xl shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">Admin Document Processing Statistics</h3>
                <p className="text-xs text-slate-400 font-mono">Cross-tenant infrastructure telemetry and storage distribution.</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 self-start sm:self-auto">
              Admin Access Only
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs font-mono">
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Enterprise Users</span>
              <p className="text-xl font-bold text-white mt-1">{adminStats.total_users}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{adminStats.active_users} active accounts</p>
            </div>
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Total Workspaces</span>
              <p className="text-xl font-bold text-white mt-1">{adminStats.total_workspaces}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Isolated partitions</p>
            </div>
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Total Documents</span>
              <p className="text-xl font-bold text-white mt-1">{adminStats.total_documents}</p>
              <p className="text-[10px] text-emerald-400 font-medium mt-0.5">{adminStats.processed_documents} processed</p>
            </div>
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Storage Utilized</span>
              <p className="text-xl font-bold text-cyan-300 mt-1">{adminStats.formatted_storage}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{adminStats.total_storage_bytes} bytes</p>
            </div>
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Total Vector Chunks</span>
              <p className="text-xl font-bold text-violet-300 mt-1">{adminStats.total_chunks}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">~{adminStats.average_chunks_per_document} per doc</p>
            </div>
            <div className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.07]">
              <span className="text-slate-400 font-medium text-[10px] uppercase">Failure Ratio</span>
              <p className="text-xl font-bold text-emerald-400 mt-1">
                {adminStats.failed_documents > 0
                  ? `${((adminStats.failed_documents / adminStats.total_documents) * 100).toFixed(1)}%`
                  : '0.0%'}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Zero fault baseline</p>
            </div>
          </div>

          {/* Breakdown by file format */}
          {adminStats.documents_by_type && Object.keys(adminStats.documents_by_type).length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-slate-400 font-semibold text-[10px] uppercase tracking-wider">Repository Formats:</span>
              {Object.entries(adminStats.documents_by_type).map(([ext, count]) => (
                <span
                  key={ext}
                  className="px-2.5 py-1 rounded-xl bg-white/[0.03] border border-white/[0.08] text-slate-200 text-xs flex items-center gap-2"
                >
                  <span className={`font-bold uppercase text-[10px] px-1.5 py-0.5 rounded ${getFormatBadgeColor(ext)}`}>{ext}</span>
                  <span className="font-semibold text-white">{count} files</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
