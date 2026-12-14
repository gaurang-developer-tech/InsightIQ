import { useState } from 'react';
import { ShieldCheck, Info, Code } from 'lucide-react';
import { formatEvidenceEntries, summarizeEvidence } from '../../lib/formatEvidence';

export default function EvidenceCard({ recommendation, evidence, confidence, source }) {
  const [showRaw, setShowRaw] = useState(false);
  const summary = summarizeEvidence(evidence);
  const entries = formatEvidenceEntries(evidence);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
      <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
        <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <ShieldCheck size={16} className="text-blue-500" /> Evidence-Based AI
        </h4>
        <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-500">
          <span>Confidence: {(confidence * 100).toFixed(0)}%</span>
          <span>Source: {source}</span>
        </div>
      </div>

      <div className="mb-4">
        <p className="text-white text-lg font-medium">"{recommendation}"</p>
      </div>

      {entries.length > 0 && (
        <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Info size={15} className="text-slate-400" />
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                Supporting Evidence
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2 py-0.5 rounded-md transition-colors"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {entries.map(({ key, label, value }) => (
              <div
                key={key}
                className="bg-slate-900/70 border border-slate-800/80 rounded-lg px-3 py-2"
              >
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </span>
                <span className="block text-sm font-semibold text-slate-100 mt-0.5">
                  {value}
                </span>
              </div>
            ))}
          </div>

          {showRaw && (
            <pre className="mt-3 text-xs text-slate-400 bg-slate-900 p-3 rounded-lg overflow-x-auto border border-slate-800">
              {JSON.stringify(evidence, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
