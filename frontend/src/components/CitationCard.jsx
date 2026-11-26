import React, { useState } from 'react';
import { FileText, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';

export default function CitationCard({ citation, index }) {
  const [expanded, setExpanded] = useState(false);
  const scorePercent = Math.min(100, Math.round((citation.score || 0) * 100));

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs shadow-sm hover:border-brand-400 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 truncate">
          <span className="w-5 h-5 rounded bg-brand-100 text-brand-700 font-bold flex items-center justify-center shrink-0">
            {index}
          </span>
          <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-semibold text-slate-800 truncate" title={citation.filename}>
            {citation.filename}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
            Page {citation.page || 1}
          </span>
          <span
            className={`px-2 py-0.5 rounded font-medium ${
              scorePercent > 60
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {scorePercent}% Match
          </span>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-slate-700 p-0.5"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2.5 pt-2 border-t border-slate-100">
          <p className="text-slate-600 leading-relaxed font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200">
            "{citation.excerpt}"
          </p>
        </div>
      )}
    </div>
  );
}
