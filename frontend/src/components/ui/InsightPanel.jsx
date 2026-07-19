import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, Lightbulb, HelpCircle, Search, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function InsightPanel({ insight }) {
  const [open, setOpen] = useState(true);

  if (!insight) return null;

  return (
    <div className="mt-4 border-t border-slate-800">
      <button
        onClick={() => setOpen((p) => !p)}
        className="w-full flex items-center justify-between px-1 pt-4 pb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-slate-300 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Lightbulb size={13} className="text-amber-400" />
          Business Insight
        </div>
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">

              {/* Business Question */}
              <div className="rounded-lg p-3" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <HelpCircle size={12} className="text-blue-400" />
                  <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Business Question</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{insight.question}</p>
              </div>

              {/* Key Finding */}
              <div className="rounded-lg p-3" style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <Search size={12} className="text-violet-400" />
                  <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">Key Finding</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{insight.finding}</p>
              </div>

              {/* Recommended Action */}
              <div className="rounded-lg p-3" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <CheckCircle2 size={12} className="text-emerald-400" />
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Recommended Action</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{insight.action}</p>
              </div>

              {/* Risk Flag */}
              <div className="rounded-lg p-3" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <AlertTriangle size={12} className="text-amber-400" />
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Risk Flag</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{insight.risk}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
