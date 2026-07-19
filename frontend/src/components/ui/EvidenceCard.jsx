import { ShieldCheck, Info } from 'lucide-react';

export default function EvidenceCard({ recommendation, evidence, confidence, source }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
      <div className="flex justify-between items-start mb-4">
        <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
           <ShieldCheck size={16} className="text-blue-500" /> Evidence-Based AI
        </h4>
        <div className="flex gap-3 text-xs font-mono text-slate-500">
          <span>Confidence: {(confidence * 100).toFixed(0)}%</span>
          <span>Source: {source}</span>
        </div>
      </div>
      
      <div className="mb-4">
        <p className="text-white text-lg font-medium">"{recommendation}"</p>
      </div>

      <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
        <div className="flex items-center gap-2 mb-3">
          <Info size={16} className="text-slate-400" />
          <span className="text-xs text-slate-400 font-semibold uppercase">Supporting Evidence</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(evidence).map(([key, value]) => (
            <div key={key}>
              <span className="block text-xs text-slate-500 capitalize">{key.replace(/_/g, ' ')}</span>
              <span className="block text-sm text-slate-300 font-mono mt-1">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
