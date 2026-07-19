import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';


const fmt = {
  currency: (v) => {
    if (v == null) return '—';
    if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
    if (Math.abs(v) >= 1_000)     return `$${(v / 1_000).toFixed(1)}K`;
    return `$${Number(v).toFixed(0)}`;
  },
  percent: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
  number: (v)  => (v == null ? '—' : Number(v).toLocaleString()),
};

const VARIANTS = {
  revenue:   { color: '#14b8a6', bg: 'from-teal-500/10',    icon: '💰', def: 'Total incoming cash from operations.', formula: 'Σ Amount', action: 'Increase traffic or average order value.' },
  profit:    { color: '#10b981', bg: 'from-emerald-500/10', icon: '📈', def: 'Revenue remaining after subtracting COGS.', formula: 'Revenue - COGS', action: 'Reduce discounting or supplier costs.' },
  orders:    { color: '#8b5cf6', bg: 'from-violet-500/10',  icon: '🛒', def: 'Total number of transactions.', formula: 'Count(Orders)', action: 'Optimize conversion rate.' },
  margin:    { color: '#f59e0b', bg: 'from-amber-500/10',   icon: '💹', def: 'Percentage of revenue retained as profit.', formula: '(Profit / Revenue) * 100', action: 'If <15%, audit supplier pricing.' },
  growth:    { color: '#3b82f6', bg: 'from-blue-500/10',    icon: '🚀', def: 'Period-over-period revenue change.', formula: '(Current - Prev) / Prev', action: 'Invest in marketing if flat.' },
  customers: { color: '#ec4899', bg: 'from-pink-500/10',    icon: '👥', def: 'Unique individuals who purchased.', formula: 'Count Distinct(Customers)', action: 'Improve retention and loyalty.' },
  aov:       { color: '#06b6d4', bg: 'from-cyan-500/10',    icon: '🎯', def: 'Average amount spent per order.', formula: 'Revenue / Orders', action: 'Bundle products or increase free shipping threshold.' },
};

export default function KPICard({ label, value, format = 'currency', trend, trendLabel, variant = 'revenue', index = 0 }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const { color, bg, icon, def, formula, action } = VARIANTS[variant] || VARIANTS.revenue;

  const formatted = format === 'currency' ? fmt.currency(value)
    : format === 'percent'  ? fmt.percent(value)
    : fmt.number(value);

  const trendDir = trend > 0 ? 'up' : trend < 0 ? 'down' : 'flat';
  const trendClass = trendDir === 'up' ? 'trend-up' : trendDir === 'down' ? 'trend-down' : 'trend-flat';
  const TrendIcon = trendDir === 'up' ? TrendingUp : trendDir === 'down' ? TrendingDown : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4, ease: 'easeOut' }}
      className="card card-hover p-5 relative"
    >
      {/* Background gradient accent */}
      <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
        <div className={`absolute inset-0 bg-gradient-to-br ${bg} to-transparent opacity-60`} />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 relative">
          <div className="flex items-center gap-2">
             <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</span>
             <button 
                onMouseEnter={() => setShowTooltip(true)} 
                onMouseLeave={() => setShowTooltip(false)}
                className="text-slate-600 hover:text-slate-400 transition-colors"
             >
                <Info size={14} />
             </button>
             
             <AnimatePresence>
                {showTooltip && (
                   <motion.div 
                     initial={{ opacity: 0, y: 5 }} 
                     animate={{ opacity: 1, y: 0 }} 
                     exit={{ opacity: 0, y: 5 }}
                     className="absolute left-0 top-6 w-64 p-3 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 text-left pointer-events-none"
                   >
                      <p className="text-xs text-slate-300 font-medium mb-1">{def}</p>
                      <p className="text-[10px] text-blue-400 font-mono mb-2">f(x): {formula}</p>
                      <div className="pt-2 border-t border-slate-700">
                         <p className="text-[10px] text-emerald-400 uppercase tracking-wider font-semibold mb-0.5">Recommended Action</p>
                         <p className="text-xs text-slate-400">{action}</p>
                      </div>
                   </motion.div>
                )}
             </AnimatePresence>
          </div>
          <span className="text-lg">{icon}</span>
        </div>

        {/* Value */}
        <div className="animate-count-up">
          <span className="text-2xl font-bold text-white tracking-tight">{formatted}</span>
        </div>

        {/* Trend */}
        {trend != null && (
          <div className="flex items-center gap-2 mt-3">
            <span className={trendClass}>
              <TrendIcon size={10} className="inline mr-0.5" />
              {Math.abs(trend).toFixed(1)}%
            </span>
            <span className="text-xs text-slate-600">{trendLabel || 'vs prev period'}</span>
          </div>
        )}

        {/* Accent bar */}
        <div className="mt-4 h-0.5 rounded-full" style={{ background: `linear-gradient(90deg, ${color} 0%, transparent 100%)` }} />
      </div>
    </motion.div>
  );
}
