import { motion } from 'framer-motion';
import InsightPanel from './InsightPanel';

export default function ChartCard({ title, subtitle, children, insight, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.4, ease: 'easeOut' }}
      className="card flex flex-col p-5"
    >
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-white tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex-1 w-full h-[300px] min-h-[300px] min-w-0">
        {children}
      </div>
      
      {insight && <InsightPanel insight={insight} />}
    </motion.div>
  );
}
