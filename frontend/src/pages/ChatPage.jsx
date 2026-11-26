import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import api from '../services/api';
import CitationCard from '../components/CitationCard';
import { 
  Send, 
  Sparkles, 
  MessageSquare, 
  Plus, 
  Trash2, 
  Clock, 
  Zap, 
  SlidersHorizontal,
  Bot,
  User,
  AlertCircle
} from 'lucide-react';

export default function ChatPage() {
  const { activeWorkspace } = useWorkspace();
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [useHybrid, setUseHybrid] = useState(true);
  const [useRerank, setUseRerank] = useState(true);
  const messagesEndRef = useRef(null);

  const fetchConversations = async () => {
    if (!activeWorkspace) return;
    try {
      const res = await api.get(`/chat/conversations?workspace_id=${activeWorkspace.id}`);
      setConversations(res.data.conversations);
      if (res.data.conversations.length > 0 && !activeConvId) {
        selectConversation(res.data.conversations[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const selectConversation = async (convId) => {
    setActiveConvId(convId);
    try {
      const res = await api.get(`/chat/conversations/${convId}`);
      setMessages(res.data.messages || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchConversations();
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
    if (!window.confirm('Delete this conversation history?')) return;
    try {
      await api.delete(`/chat/conversations/${convId}`);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputQuery.trim() || !activeWorkspace || loading) return;

    const queryText = inputQuery.trim();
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
        content: 'Error: Failed to process query. Please check that backend services are active.',
        sources_json: [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden">
      {/* Left Chat Threads Sidebar */}
      <div className="w-72 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-200">
          <button
            onClick={handleNewChat}
            className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" /> New Copilot Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => selectConversation(conv.id)}
              className={`p-2.5 rounded-lg text-xs cursor-pointer flex items-center justify-between group transition-colors ${
                activeConvId === conv.id
                  ? 'bg-brand-50 text-brand-900 font-semibold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-brand-600" />
                <span className="truncate">{conv.title}</span>
              </div>
              <button
                onClick={(e) => handleDeleteConversation(e, conv.id)}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {conversations.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-400">
              No conversation history yet.
            </div>
          )}
        </div>
      </div>

      {/* Right Chat Main Area */}
      <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
        {/* Top Control Bar */}
        <div className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Enterprise Knowledge Grounding
            </span>
          </div>
          {/* Toggles */}
          <div className="flex items-center gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-600">
              <input
                type="checkbox"
                checked={useHybrid}
                onChange={(e) => setUseHybrid(e.target.checked)}
                className="rounded text-brand-600 focus:ring-brand-500"
              />
              <span>Hybrid Search</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-600">
              <input
                type="checkbox"
                checked={useRerank}
                onChange={(e) => setUseRerank(e.target.checked)}
                className="rounded text-brand-600 focus:ring-brand-500"
              />
              <span>Reranking</span>
            </label>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 && (
            <div className="max-w-md mx-auto text-center py-20 text-slate-400 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-600 flex items-center justify-center mx-auto shadow-sm">
                <Bot className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">Ask Anything About Your Documents</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                The Enterprise Knowledge Copilot uses LangGraph query rewriting, pgvector dense retrieval,
                keyword hybrid fusion, and relevance grading to synthesize grounded, cited responses.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 max-w-4xl ${
                msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
              }`}
            >
              {/* Avatar */}
              <div
                className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center font-bold text-xs ${
                  msg.sender === 'user'
                    ? 'bg-slate-800 text-white'
                    : 'bg-brand-600 text-white shadow-sm'
                }`}
              >
                {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              {/* Message Bubble */}
              <div className="space-y-3 flex-1">
                <div
                  className={`p-4 rounded-xl text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-none ml-auto max-w-xl'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Telemetry info for assistant */}
                  {msg.sender === 'assistant' && msg.latency_ms && (
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center gap-3 text-[11px] text-slate-400 font-mono">
                      <span className="flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" />
                        {msg.latency_ms} ms
                      </span>
                      {msg.rewritten_query && (
                        <span className="truncate max-w-xs" title={msg.rewritten_query}>
                          Rewritten: "{msg.rewritten_query}"
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Sources / Citations */}
                {msg.sender === 'assistant' && msg.sources_json && msg.sources_json.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-brand-600" />
                      Grounded Citations ({msg.sources_json.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {msg.sources_json.map((c, i) => (
                        <CitationCard key={i} citation={c} index={i + 1} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 max-w-2xl">
              <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-white border border-slate-200 rounded-xl rounded-tl-none p-4 shadow-sm text-xs text-slate-500 flex items-center gap-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-brand-600 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-brand-600 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                  <div className="w-2 h-2 bg-brand-600 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                </div>
                <span>Executing LangGraph hybrid retrieval and grounding...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Input Area */}
        <div className="p-4 bg-white border-t border-slate-200">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex gap-2">
            <textarea
              rows={1}
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask a question grounded in your workspace documents... (Enter to send, Shift+Enter for newline)"
              className="flex-1 resize-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800"
            />
            <button
              type="submit"
              disabled={loading || !inputQuery.trim()}
              className="px-5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-md font-semibold text-sm flex items-center justify-center transition-all disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
