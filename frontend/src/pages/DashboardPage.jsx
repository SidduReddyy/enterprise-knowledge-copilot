import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
  Plus
} from 'lucide-react';

export default function DashboardPage() {
  const { activeWorkspace } = useWorkspace();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeWorkspace) {
      setLoading(true);
      api
        .get(`/dashboard/stats?workspace_id=${activeWorkspace.id}`)
        .then((res) => setStats(res.data))
        .catch((err) => console.error(err))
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
      sub: `${stats?.processed_documents ?? 0} indexed`,
      icon: Files,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      title: 'Vector Chunks',
      value: stats?.total_chunks ?? 0,
      sub: 'pgvector embedded',
      icon: Layers,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
    },
    {
      title: 'Copilot Sessions',
      value: stats?.total_conversations ?? 0,
      sub: 'Active RAG threads',
      icon: MessageSquare,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      title: 'Processing Health',
      value: stats?.failed_documents ? `${stats.failed_documents} Failed` : '100% Healthy',
      sub: 'Zero ingestion faults',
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
            Real-time status of ingested enterprise documents, vector partitions, and conversational queries.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-sm font-medium shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> Upload Docs
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors"
          >
            <MessageSquare className="w-4 h-4" /> Start Copilot Chat
          </Link>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {card.title}
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{card.value}</h3>
                <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
              </div>
              <div className={`p-3 rounded-xl ${card.bg} ${card.color}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Documents */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-800">Recent Documents</h2>
            <Link
              to="/documents"
              className="text-xs text-brand-600 hover:underline flex items-center gap-1 font-medium"
            >
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {stats?.recent_documents?.length ? (
            <div className="divide-y divide-slate-100">
              {stats.recent_documents.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 text-slate-600 rounded-lg">
                      <Files className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800">{doc.filename}</p>
                      <p className="text-xs text-slate-400">
                        {(doc.file_size / 1024).toFixed(1)} KB &bull; {doc.chunk_count} chunks
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                      doc.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : doc.status === 'FAILED'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">No documents uploaded yet.</p>
          )}
        </div>

        {/* Recent Conversations */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-800">Recent AI Sessions</h2>
            <Link
              to="/chat"
              className="text-xs text-brand-600 hover:underline flex items-center gap-1 font-medium"
            >
              Open Copilot <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {stats?.recent_conversations?.length ? (
            <div className="divide-y divide-slate-100">
              {stats.recent_conversations.map((conv) => (
                <div key={conv.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-50 text-brand-600 rounded-lg">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800 truncate max-w-xs">
                        {conv.title}
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(conv.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/chat"
                    className="text-xs font-semibold text-brand-600 hover:text-brand-800"
                  >
                    Resume
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">No chat conversations yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
