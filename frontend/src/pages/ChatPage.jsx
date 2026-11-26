import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import CitationCard from '../components/CitationCard';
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
  HelpCircle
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
    addToast('Answer copied to clipboard', 'info', 2000);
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
        content: 'Error: Failed to process query. Please verify that backend services are active.',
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
      query: 'What is the response time requirement for SEV-1 incidents?',
    },
    {
      title: 'AI Data Governance',
      query: 'What are the rules regarding enterprise customer data privacy and AI training?',
    },
    {
      title: 'Disaster Recovery Protocols',
      query: 'Explain the disaster recovery RPO and DNS failover protocols.',
    },
    {
      title: 'Cloud Architecture Guidelines',
      query: 'What are the cloud architecture best practices for PostgreSQL pgvector storage?',
    },
  ];

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden bg-slate-50">
      {/* Left Conversations Sidebar */}
      <div className="w-80 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-200">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Recent Threads ({conversations.length})
          </p>

          {conversations.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-slate-400">
              <MessageSquare className="w-6 h-6 mx-auto mb-2 text-slate-300" />
              <span>No conversations in this workspace yet.</span>
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={`group flex items-center justify-between p-3 rounded-xl text-xs cursor-pointer transition-colors ${
                  activeConvId === c.id
                    ? 'bg-brand-50 text-brand-900 border border-brand-200 font-semibold shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <MessageSquare
                    className={`w-4 h-4 shrink-0 ${
                      activeConvId === c.id ? 'text-brand-600' : 'text-slate-400'
                    }`}
                  />
                  <div className="truncate">
                    <p className="truncate">{c.title}</p>
                    <p className="text-[10px] text-slate-400 font-normal">
                      {new Date(c.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDeleteConversation(e, c.id)}
                  title="Delete Conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Retrieval Settings Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/60 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 mb-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-600" />
            <span>RAG Search Configuration</span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Document Scope Filter
            </label>
            <select
              value={filterDocId}
              onChange={(e) => setFilterDocId(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs text-slate-700 font-medium focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All Documents in Workspace</option>
              {workspaceDocs.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.filename}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between cursor-pointer text-slate-600">
            <span>Hybrid Search (RRF)</span>
            <input
              type="checkbox"
              checked={useHybrid}
              onChange={(e) => setUseHybrid(e.target.checked)}
              className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer text-slate-600">
            <span>Re-ranking Node</span>
            <input
              type="checkbox"
              checked={useRerank}
              onChange={(e) => setUseRerank(e.target.checked)}
              className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full bg-slate-50 overflow-hidden">
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            /* Empty State with Starters */
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center py-10">
              <div className="w-16 h-16 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4 shadow-sm border border-brand-100">
                <Sparkles className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Enterprise AI Copilot</h2>
              <p className="text-xs text-slate-500 mt-2 max-w-md leading-relaxed">
                Ask questions against documents in{' '}
                <strong className="text-slate-800">{activeWorkspace?.name}</strong>. Powered by LangGraph cyclical workflows, pgvector hybrid search, and strict citation grounding.
              </p>

              {/* Sample Prompts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 w-full text-left">
                {samplePrompts.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => executeQuery(p.query)}
                    className="p-4 bg-white rounded-xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition-all text-xs group"
                  >
                    <p className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                      {p.title}
                    </p>
                    <p className="text-slate-500 mt-1 line-clamp-2 leading-relaxed font-normal">
                      "{p.query}"
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-4 max-w-4xl mx-auto ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {/* Assistant Avatar */}
                {msg.sender === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-1">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-5 text-sm shadow-sm ${
                    msg.sender === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                  }`}
                >
                  {/* Assistant Header Metadata */}
                  {msg.sender === 'assistant' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-100 text-[11px] text-slate-400">
                      <div className="flex items-center gap-3">
                        {msg.latency_ms && (
                          <span className="flex items-center gap-1 font-mono text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                            <Clock className="w-3 h-3" /> {msg.latency_ms} ms
                          </span>
                        )}
                        {msg.rewritten_query && msg.rewritten_query !== messages[0]?.content && (
                          <span className="text-slate-500 font-medium truncate max-w-xs" title={`Rewritten: ${msg.rewritten_query}`}>
                            Rewritten: <em>"{msg.rewritten_query}"</em>
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => copyToClipboard(msg.content, msg.id)}
                        className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Main Response Prose */}
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>

                  {/* Grounded Citation Sources */}
                  {msg.sources_json && msg.sources_json.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Retrieved Sources & Citations ({msg.sources_json.length})
                      </p>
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
                  <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 shadow-sm mt-1 font-bold text-xs">
                    U
                  </div>
                )}
              </div>
            ))
          )}

          {/* Loading Pulse */}
          {loading && (
            <div className="flex gap-4 max-w-4xl mx-auto justify-start animate-pulse">
              <div className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-4 text-xs text-slate-500 shadow-sm flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-600" />
                <span>LangGraph rewriting query & retrieving grounded chunks...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-center">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={`Ask anything about documents in ${activeWorkspace?.name || 'this workspace'}...`}
              disabled={loading}
              className="w-full pl-4 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white shadow-inner transition-all"
            />
            <button
              type="submit"
              disabled={loading || !inputQuery.trim()}
              className="absolute right-2 p-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="text-center text-[11px] text-slate-400 mt-2">
            Answers are strictly grounded in retrieved vector chunks. Sources and page numbers are automatically cross-validated.
          </p>
        </div>
      </div>
    </div>
  );
}
