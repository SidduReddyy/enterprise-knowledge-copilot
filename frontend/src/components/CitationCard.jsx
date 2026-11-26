import React, { useState } from 'react';
import { FileText, ChevronDown, ChevronUp, Sparkles, BookOpen } from 'lucide-react';

export default function CitationCard({ citation, index }) {
  const [expanded, setExpanded] = useState(false);
  const scorePercent = Math.min(100, Math.round((citation.score || 0) * 100));

  let matchBadgeColor = 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30';
  if (scorePercent >= 75) {
    matchBadgeColor = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 shadow-[0_0_10px_rgba(16,185,129,0.2)]';
  } else if (scorePercent < 45) {
    matchBadgeColor = 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  }

  const documentName = citation.filename || citation.document_name || citation.title || 'Enterprise Policy Document';

  return (
    <div className="bg-cyber-900/70 border border-white/[0.08] hover:border-cyan-500/40 rounded-xl p-3 text-xs shadow-glass backdrop-blur-md transition-all duration-200 group">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 truncate min-w-0">
          <span className="w-5 h-5 rounded-lg bg-gradient-to-tr from-cyan-500 to-violet-600 text-white font-mono font-bold text-[10px] flex items-center justify-center shrink-0 shadow-sm">
            {index}
          </span>
          <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-semibold text-slate-200 truncate group-hover:text-cyan-200 transition-colors" title={documentName}>
            {documentName}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-white/[0.04] text-slate-300 border border-white/[0.07] px-2 py-0.5 rounded-lg font-mono text-[10px]">
            Page {citation.page || 1}
          </span>
          <span className={`px-2 py-0.5 rounded-lg font-mono text-[10px] font-bold border ${matchBadgeColor}`}>
            {scorePercent}% Match
          </span>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-colors"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.06] animate-in fade-in duration-150">
          <div className="bg-cyber-950/90 p-3 rounded-lg border border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between text-[9px] font-mono text-cyan-400">
              <span className="font-semibold uppercase tracking-wider">Exact Source Excerpt</span>
              <span className="text-slate-500">Page {citation.page || 1}</span>
            </div>
            <p className="text-slate-300 leading-relaxed font-mono text-[11px] whitespace-pre-wrap selection:bg-cyan-500/30">
              "{citation.excerpt}"
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
