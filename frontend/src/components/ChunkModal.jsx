import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Layers, Hash, BookOpen, Clock, FileCode } from 'lucide-react';
import api from '../services/api';

export default function ChunkModal({ document, onClose }) {
  const [chunks, setChunks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (document) {
      api
        .get(`/documents/${document.id}/chunks`)
        .then((res) => setChunks(res.data))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [document]);

  if (!document) return null;

  return createPortal(
    <div className="fixed inset-0 bg-cyber-950/85 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
      <div className="bg-cyber-900/95 rounded-2xl shadow-glass-lg w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden border border-white/[0.1] backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-tr from-cyan-500/20 to-violet-500/20 text-cyan-300 border border-cyan-500/30 rounded-xl shadow-neon-cyan">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                {document.filename}
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                  {document.chunk_count} Chunks
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 font-mono">
                pgvector 1536-dim vector chunk partitions & token metadata
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="text-center py-16 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400 font-mono">Loading vector chunks from PostgreSQL...</p>
            </div>
          ) : chunks.length === 0 ? (
            <div className="text-center py-16 text-slate-400 text-xs font-mono">
              No chunks generated yet for this document.
            </div>
          ) : (
            chunks.map((c) => (
              <div key={c.id} className="border border-white/[0.08] rounded-xl p-4 bg-white/[0.02] hover:border-cyan-500/30 transition-all duration-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2 py-0.5 bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 rounded-lg">
                    <Hash className="w-3 h-3 text-cyan-400" /> Chunk #{c.chunk_index}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                    <span>Page {c.metadata_json?.page || 1}</span>
                    <span>&bull;</span>
                    <span className="text-slate-300 font-semibold">
                      {c.metadata_json?.char_length || c.content.length} chars
                    </span>
                  </div>
                </div>
                <div className="bg-cyber-950/80 p-3.5 rounded-lg border border-white/[0.06]">
                  <p className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap selection:bg-cyan-500/30">
                    {c.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between text-xs font-mono">
          <span className="text-[11px] text-slate-400">
            Token-aware recursive chunking with 200 character overlap
          </span>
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
