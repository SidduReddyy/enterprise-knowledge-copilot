import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import CitationCard from '../components/CitationCard';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send, 
  Sparkles, 
  Plus, 
  Trash2, 
  MessageSquare, 
  SlidersHorizontal, 
  Clock, 
  Check, 
  Copy, 
  RefreshCw,
  FileText,
  AlertCircle,
  HelpCircle,
  Cpu,
  Layers,
  ChevronRight,
  Activity,
  Zap,
  ShieldCheck
} from 'lucide-react';

export default function ChatPage() {
  const { activeWorkspace } = useWorkspace();
  const { addToast } = useToast();
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Advanced RAG Controls
  const [useHybrid, setUseHybrid] = useState(true);
  const [useRerank, setUseRerank] = useState(true);
  const [workspaceDocs, setWorkspaceDocs] = useState([]);
  const [filterDocId, setFilterDocId] = useState('');

  const messagesEndRef = useRef(null);

  const fetchConversations = async () => {
    if (!activeWorkspace) return;
    try {
      const [convsRes, docsRes] = await Promise.all([
        api.get(`/chat/conversations?workspace_id=${activeWorkspace.id}`),
        api.get(`/documents?workspace_id=${activeWorkspace.id}&limit=50`),
      ]);
      setConversations(convsRes.data.conversations || []);
      setWorkspaceDocs(docsRes.data.documents || []);
    } catch (err) {
      console.error('Failed to load conversations or documents:', err);
    }
  };

  const selectConversation = async (convId) => {
    setActiveConvId(convId);
    try {
      const res = await api.get(`/chat/conversations/${convId}`);
      setMessages(res.data.messages || []);
    } catch (err) {
      console.error('Failed to fetch conversation history:', err);
      addToast('Failed to load conversation history', 'error');
    }
  };

  useEffect(() => {
    fetchConversations();
    handleNewChat();
  }, [activeWorkspace]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    if (!window.confirm('Delete this conversation history thread?')) return;
    try {
      await api.delete(`/chat/conversations/${convId}`);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      addToast('Conversation thread deleted', 'info');
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch (err) {
      console.error(err);
      addToast('Failed to delete conversation', 'error');
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    addToast('Grounded answer copied to clipboard', 'info', 2000);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const executeQuery = async (queryText) => {
    if (!queryText.trim() || !activeWorkspace || loading) return;

    setInputQuery('');

    // Optimistically append user message
    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      sender: 'user',
      content: queryText,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setLoading(true);

    try {
      const res = await api.post('/chat', {
        workspace_id: activeWorkspace.id,
        conversation_id: activeConvId,
        query: queryText,
        use_hybrid_search: useHybrid,
        use_reranking: useRerank,
        document_ids: filterDocId ? [filterDocId] : null,
      });

      const assistantMsg = {
        id: res.data.message_id,
        sender: 'assistant',
        content: res.data.answer,
        sources_json: res.data.sources || [],
        latency_ms: res.data.latency_ms,
        confidence_score: res.data.confidence_score,
        rewritten_query: res.data.rewritten_query,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      if (!activeConvId) {
        setActiveConvId(res.data.conversation_id);
        fetchConversations();
      }
    } catch (err) {
      const errorMsg = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        content: 'Error: Failed to process query. Please verify that backend services and pgvector storage are reachable.',
        sources_json: [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
      addToast('Error communicating with RAG backend', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeQuery(inputQuery);
  };

  const samplePrompts = [
    {
      title: 'Incident Response SLAs',
      query: 'What is the response time and notification requirement for SEV-1 incidents?',
      tag: 'Playbook'
    },
    {
      title: 'AI Data Governance',
      query: 'What are the rules regarding enterprise customer data privacy and AI model training?',
      tag: 'Governance'
    },
    {
      title: 'Password & Encryption Policy',
      query: 'Summarize password rotation rules and encryption standards across security policies.',
      tag: 'Security'
    },
    {
      title: 'Cloud Architecture & RPO',
      query: 'What are the cloud disaster recovery RPO and multi-region redundancy requirements?',
      tag: 'Cloud'
    },
  ];

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden bg-cyber-950 relative">
      {/* Left Conversations Sidebar */}
      <div className="w-80 bg-cyber-900/80 backdrop-blur-2xl border-r border-white/[0.08] flex flex-col shrink-0 relative z-10">
        <div className="p-4 border-b border-white/[0.08]">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-neon-cyan transition-all duration-200 group"
          >
            <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
            Recent Threads ({conversations.length})
          </p>

          {conversations.length === 0 ? (
            <div className="text-center py-12 px-4 text-xs font-mono text-slate-500">
              <MessageSquare className="w-6 h-6 mx-auto mb-2 text-slate-600" />
              <span>No conversations in this workspace yet.</span>
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={`group flex items-center justify-between p-3 rounded-xl text-xs cursor-pointer transition-all duration-200 border ${
                  activeConvId === c.id
                    ? 'bg-gradient-to-r from-cyan-500/15 to-blue-500/10 text-cyan-200 border-cyan-500/40 font-semibold shadow-neon-cyan'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-white border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <MessageSquare
                    className={`w-4 h-4 shrink-0 ${
                      activeConvId === c.id ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="truncate">
                    <p className="truncate text-xs">{c.title}</p>
                    <p className="text-[10px] font-mono text-slate-500 font-normal">
                      {new Date(c.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDeleteConversation(e, c.id)}
                  title="Delete Conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Retrieval Settings HUD Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-white/[0.02] space-y-3 text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-200 font-bold mb-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-[11px] uppercase tracking-wider">RAG Search Config</span>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Document Scope
            </label>
            <select
              value={filterDocId}
              onChange={(e) => setFilterDocId(e.target.value)}
              className="w-full bg-cyber-950 border border-white/10 rounded-lg p-1.5 text-xs text-slate-200 font-medium focus:outline-none focus:border-cyan-500/60 transition-colors cursor-pointer"
            >
              <option value="">All Documents in Workspace</option>
              {workspaceDocs.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.filename}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-1 border-t border-white/[0.06]">
            <label className="flex items-center justify-between cursor-pointer text-slate-300 hover:text-white transition-colors text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                Hybrid Search (RRF)
              </span>
              <input
                type="checkbox"
                checked={useHybrid}
                onChange={(e) => setUseHybrid(e.target.checked)}
                className="rounded bg-cyber-950 border-white/20 text-cyan-500 focus:ring-0 focus:ring-offset-0 cursor-pointer w-3.5 h-3.5"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer text-slate-300 hover:text-white transition-colors text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                Re-ranking Node
              </span>
              <input
                type="checkbox"
                checked={useRerank}
                onChange={(e) => setUseRerank(e.target.checked)}
                className="rounded bg-cyber-950 border-white/20 text-violet-500 focus:ring-0 focus:ring-offset-0 cursor-pointer w-3.5 h-3.5"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full bg-cyber-950 overflow-hidden relative">
        {/* Top Scope Pill Banner */}
        <div className="h-11 px-5 border-b border-white/[0.06] bg-cyber-900/40 backdrop-blur-md flex items-center justify-between text-xs font-mono shrink-0 gap-3 overflow-hidden">
          <div className="flex items-center gap-2 truncate min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#10b981] shrink-0" />
            <span className="text-slate-400 text-[11px] shrink-0">Querying:</span>
            <span className="text-cyan-300 font-semibold text-[11px] truncate">
              {filterDocId 
                ? workspaceDocs.find(d => d.id === filterDocId)?.filename || 'Filtered Document'
                : `"${activeWorkspace?.name}" Knowledge Base`}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-slate-400 shrink-0">
            <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-slate-300 hidden sm:inline">
              gpt-4o-mini
            </span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-300">
              pgvector 1536-d
            </span>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            /* Empty State with Starters */
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center py-6">
              <div className="relative mb-5 group">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-violet-600 text-white flex items-center justify-center shadow-neon-cyan animate-float">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div className="absolute -inset-2 bg-gradient-to-r from-cyan-500 to-violet-500 rounded-2xl blur-xl opacity-30 group-hover:opacity-60 transition duration-500 -z-10" />
              </div>

              <h2 className="text-2xl font-extrabold text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyan-300">
                Enterprise AI Copilot
              </h2>
              <p className="text-xs font-mono text-slate-400 mt-2 max-w-md leading-relaxed">
                Ask natural language questions against documents in{' '}
                <strong className="text-cyan-300">{activeWorkspace?.name}</strong>. Powered by LangGraph cyclical workflows, pgvector hybrid search, and strict citation grounding.
              </p>

              {/* Sample Prompts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-8 w-full text-left">
                {samplePrompts.map((p, idx) => (
                  <motion.button
                    key={idx}
                    whileHover={{ y: -3, scale: 1.01 }}
                    transition={{ duration: 0.15 }}
                    onClick={() => executeQuery(p.query)}
                    className="p-4 rounded-xl bg-cyber-900/80 border border-white/[0.08] hover:border-cyan-500/40 hover:shadow-neon-cyan transition-all text-xs group backdrop-blur-md relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-bold text-white group-hover:text-cyan-300 transition-colors">
                        {p.title}
                      </p>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-slate-400">
                        {p.tag}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-1 line-clamp-2 leading-relaxed font-mono text-[11px]">
                      "{p.query}"
                    </p>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3.5 max-w-4xl mx-auto ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {/* Assistant Avatar */}
                {msg.sender === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-neon-cyan mt-1">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-5 text-sm shadow-glass backdrop-blur-xl ${
                    msg.sender === 'user'
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-700 text-white border border-cyan-400/30 rounded-tr-sm shadow-neon-blue'
                      : 'bg-cyber-900/80 text-slate-100 border border-white/[0.08] rounded-tl-sm'
                  }`}
                >
                  {/* Assistant Header Metadata */}
                  {msg.sender === 'assistant' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-white/[0.08] text-[11px] font-mono text-slate-400">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {msg.latency_ms && (
                          <span className="flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-lg">
                            <Clock className="w-3 h-3" /> {msg.latency_ms} ms
                          </span>
                        )}
                        {msg.confidence_score !== undefined && (
                          <span className="flex items-center gap-1 text-cyan-300 font-semibold bg-cyan-500/10 border border-cyan-500/25 px-2 py-0.5 rounded-lg">
                            <ShieldCheck className="w-3 h-3" /> {Math.round(msg.confidence_score * 100)}% Confidence
                          </span>
                        )}
                        {msg.rewritten_query && msg.rewritten_query !== messages[0]?.content && (
                          <span className="text-slate-400 font-medium truncate max-w-xs" title={`Rewritten: ${msg.rewritten_query}`}>
                            Rewritten: <em className="text-slate-300">"{msg.rewritten_query}"</em>
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => copyToClipboard(msg.content, msg.id)}
                        className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Main Response Prose */}
                  <div className="whitespace-pre-wrap leading-relaxed text-sm text-slate-200 selection:bg-cyan-500/30 font-normal">
                    {msg.content}
                  </div>

                  {/* Grounded Citation Sources */}
                  {msg.sources_json && msg.sources_json.length > 0 && (
                    <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                          Verified Source Citations ({msg.sources_json.length})
                        </p>
                      </div>
                      <div className="space-y-2">
                        {msg.sources_json.map((c, idx) => (
                          <CitationCard key={idx} citation={c} index={idx + 1} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Avatar */}
                {msg.sender === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 shadow-glass mt-1 font-mono font-bold text-xs">
                    U
                  </div>
                )}
              </div>
            ))
          )}

          {/* Loading Pulse with Glowing Orb */}
          {loading && (
            <div className="flex gap-3.5 max-w-4xl mx-auto justify-start animate-in fade-in duration-200">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-neon-cyan">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-cyber-900/90 border border-cyan-500/30 rounded-2xl rounded-tl-sm p-4 text-xs font-mono text-cyan-300 shadow-neon-cyan flex items-center gap-3 backdrop-blur-xl">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                <span>LangGraph orchestrating query rewriting & hybrid retrieval...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-cyber-900/60 backdrop-blur-2xl border-t border-white/[0.08] relative z-20">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-center">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={`Ask anything about documents in ${activeWorkspace?.name || 'this workspace'}...`}
              disabled={loading}
              className="w-full pl-5 pr-14 py-3.5 bg-cyber-950/90 border border-white/10 rounded-2xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 shadow-glass-lg font-mono transition-all duration-200"
            />
            <button
              type="submit"
              disabled={loading || !inputQuery.trim()}
              className="absolute right-2.5 p-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl shadow-neon-cyan transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="text-center text-[10px] font-mono text-slate-500 mt-2">
            Answers are strictly grounded in retrieved vector chunks. Sources and page numbers are automatically cross-validated.
          </p>
        </div>
      </div>
    </div>
  );
}
