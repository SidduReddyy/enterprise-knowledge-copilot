import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import api from '../services/api';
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
  ChevronRight
} from 'lucide-react';

export default function DashboardPage() {
  const { activeWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recentDocs, setRecentDocs] = useState([]);
  const [recentConvs, setRecentConvs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeWorkspace) {
      setLoading(true);
      Promise.all([
        api.get(`/dashboard/stats?workspace_id=${activeWorkspace.id}`),
        api.get(`/documents?workspace_id=${activeWorkspace.id}&limit=5`),
        api.get(`/chat/conversations?workspace_id=${activeWorkspace.id}&limit=5`),
      ])
        .then(([statsRes, docsRes, convsRes]) => {
          setStats(statsRes.data);
          setRecentDocs(docsRes.data.documents || []);
          setRecentConvs(convsRes.data.conversations || []);
        })
        .catch((err) => console.error('Dashboard telemetry error:', err))
        .finally(() => setLoading(false));
    }
  }, [activeWorkspace]);

  if (!activeWorkspace) {
    return (
      <div className="p-8 text-center text-slate-500">
        Please select or create a workspace to view dashboard telemetry.
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Documents',
      value: stats?.total_documents ?? 0,
      sub: `${stats?.processed_documents ?? 0} indexed & ready`,
      icon: Files,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      title: 'Vector Chunks',
      value: stats?.total_chunks ?? 0,
      sub: 'pgvector 1536-dim partitions',
      icon: Layers,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
    },
    {
      title: 'Copilot Sessions',
      value: stats?.total_conversations ?? 0,
      sub: 'Active conversational threads',
      icon: MessageSquare,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      title: 'Processing Health',
      value: stats?.failed_documents ? `${stats.failed_documents} Failed` : '100% Operational',
      sub: stats?.failed_documents ? 'Review failed ingestions' : 'Zero ingestion faults',
      icon: stats?.failed_documents ? AlertCircle : CheckCircle2,
      color: stats?.failed_documents ? 'text-amber-600' : 'text-emerald-600',
      bg: stats?.failed_documents ? 'bg-amber-50' : 'bg-emerald-50',
    },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {activeWorkspace.name} Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time telemetry of ingested enterprise documents, vector partitions, and conversational queries.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-brand-600" /> Upload Documents
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
          >
            <MessageSquare className="w-4 h-4" /> Open AI Copilot
          </Link>
        </div>
      </div>

      {/* Top Telemetry Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`p-2.5 rounded-xl ${card.bg}`}>
                  <Icon className={`w-5 h-5 ${card.color}`} />
                </div>
              </div>
              <div className="mt-4">
                <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {loading ? '...' : card.value}
                </span>
                <p className="text-xs text-slate-500 mt-1 font-medium">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* RAG Infrastructure & Engine Status Card */}
      <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-slate-900 rounded-2xl p-6 text-white shadow-xl border border-navy-700">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-navy-700/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/20 border border-brand-400/30 flex items-center justify-center text-brand-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">LangGraph RAG Engine Active</h3>
              <p className="text-xs text-slate-400">Multi-agent cyclical retrieval with query rewriting and strict citation grounding.</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4" /> Production Ready
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-4 text-xs">
          <div className="bg-navy-800/60 rounded-xl p-3 border border-navy-700">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1">
              <Database className="w-3.5 h-3.5 text-blue-400" /> Vector Database
            </p>
            <p className="font-semibold text-slate-200">PostgreSQL 16 + pgvector</p>
          </div>
          <div className="bg-navy-800/60 rounded-xl p-3 border border-navy-700">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1">
              <Cpu className="w-3.5 h-3.5 text-purple-400" /> Embeddings
            </p>
            <p className="font-semibold text-slate-200">text-embedding-3-small (1536-dim)</p>
          </div>
          <div className="bg-navy-800/60 rounded-xl p-3 border border-navy-700">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1">
              <Search className="w-3.5 h-3.5 text-emerald-400" /> Retrieval Mode
            </p>
            <p className="font-semibold text-slate-200">Hybrid: Dense Cosine + Sparse RRF</p>
          </div>
          <div className="bg-navy-800/60 rounded-xl p-3 border border-navy-700">
            <p className="text-slate-400 flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Guardrails
            </p>
            <p className="font-semibold text-slate-200">Citation Grounding & Strict Refusal</p>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Recent Documents & Recent Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Documents */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Files className="w-5 h-5 text-brand-600" />
                <h3 className="font-bold text-slate-900 text-sm">Recent Ingested Documents</h3>
              </div>
              <Link
                to="/documents"
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recentDocs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No documents in this workspace yet.
                </div>
              ) : (
                recentDocs.map((doc) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 truncate max-w-xs">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center font-bold uppercase text-[10px] shrink-0">
                        {doc.file_type}
                      </span>
                      <div className="truncate">
                        <p className="font-semibold text-slate-800 truncate" title={doc.filename}>
                          {doc.filename}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {doc.chunk_count} chunks &bull; {(doc.file_size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        doc.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : doc.status === 'PROCESSING'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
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
            className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-600 hover:text-brand-600 flex items-center justify-center gap-1 transition-colors"
          >
            Manage Enterprise Repository <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Recent Conversations */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">Recent Copilot Threads</h3>
              </div>
              <Link
                to="/chat"
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                Open chat <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recentConvs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No conversation threads yet. Start asking questions in AI Copilot!
                </div>
              ) : (
                recentConvs.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => navigate('/chat')}
                    className="py-3 flex items-center justify-between text-xs hover:bg-slate-50/70 cursor-pointer rounded-lg px-2 transition-colors"
                  >
                    <div className="truncate max-w-xs">
                      <p className="font-semibold text-slate-800 truncate">{conv.title}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(conv.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to="/chat"
            className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-600 hover:text-emerald-600 flex items-center justify-center gap-1 transition-colors"
          >
            Start New Question Thread <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
