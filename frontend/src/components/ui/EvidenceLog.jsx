import { useState } from 'react';
import { Code, Sparkles } from 'lucide-react';
import { formatEvidenceEntries, summarizeEvidence } from '../../lib/formatEvidence';

export default function EvidenceLog({ evidence, title = 'AI Evidence Log', compact = false }) {
  const [showRaw, setShowRaw] = useState(false);

  if (!evidence || typeof evidence !== 'object' || Object.keys(evidence).length === 0) {
    return null;
  }

  const summary = summarizeEvidence(evidence);
  const entries = formatEvidenceEntries(evidence);

  return (
    <div className={compact ? 'p-3.5 bg-slate-800/70 rounded-lg border border-slate-700/60' : 'mt-5 pt-4 border-t border-slate-800'}>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
          <Sparkles size={12} className="text-indigo-400" />
          {title}
        </span>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 px-2 py-0.5 rounded-md transition-colors"
        >
          <Code size={11} />
          <span>{showRaw ? 'Hide Raw JSON' : 'View Raw JSON'}</span>
        </button>
      </div>

      {summary && (
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3">
          {summary}
        </p>
      )}

      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
        {entries.map(({ key, label, value }) => (
          <div
            key={key}
            className="bg-slate-950/80 border border-slate-800/90 rounded-lg px-3 py-2 flex flex-col justify-between"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {label}
            </span>
            <span className="text-sm font-semibold text-slate-100 mt-0.5 truncate" title={value}>
              {value}
            </span>
          </div>
        ))}
      </div>

      {showRaw && (
        <pre className="mt-3 text-xs text-slate-400 bg-slate-950 p-3 rounded-lg overflow-x-auto border border-slate-800/70">
          {JSON.stringify(evidence, null, 2)}
        </pre>
      )}
    </div>
  );
}
