import React, { useState, useEffect } from 'react';
import { X, Layers, Hash } from 'lucide-react';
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

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-100 text-brand-700 rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">{document.filename}</h2>
              <p className="text-xs text-slate-500">
                Vector chunk partitions ({document.chunk_count} total chunks)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="text-center py-12 text-slate-400">Loading vector chunks...</div>
          ) : chunks.length === 0 ? (
            <div className="text-center py-12 text-slate-400">No chunks generated yet.</div>
          ) : (
            chunks.map((c) => (
              <div key={c.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 bg-brand-100 text-brand-700 rounded">
                    <Hash className="w-3 h-3" /> Chunk #{c.chunk_index}
                  </span>
                  <span className="text-xs text-slate-400">
                    Page {c.metadata_json?.page || 1} &bull; {c.metadata_json?.char_length || c.content.length} chars
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed font-mono bg-white p-3 rounded border border-slate-200">
                  {c.content}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
