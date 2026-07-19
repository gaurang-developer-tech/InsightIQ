import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, CheckCircle, XCircle, AlertTriangle, Lightbulb } from 'lucide-react';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import api from '../lib/api';

export default function DecisionTimeline() {
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (datasetId) {
      setLoading(true);
      api.get(`/api/v1/decisions/timeline?datasetId=${datasetId}`)
        .then(res => setEvents(res.data.data))
        .finally(() => setLoading(false));
    }
  }, [datasetId]);

  const getEventIcon = (type, status) => {
    if (status === 'ACCEPTED') return <CheckCircle className="text-emerald-400 bg-emerald-500/20 rounded-full" size={24} />;
    if (status === 'REJECTED') return <XCircle className="text-rose-400 bg-rose-500/20 rounded-full" size={24} />;
    if (status === 'COMPLETED') return <CheckCircle className="text-blue-400 bg-blue-500/20 rounded-full" size={24} />;
    if (type === 'ANOMALY_DETECTED' || type === 'RISK_IDENTIFIED') return <AlertTriangle className="text-amber-400 bg-amber-500/20 p-1 rounded-full" size={24} />;
    return <Lightbulb className="text-slate-400 bg-slate-800 p-1 rounded-full" size={24} />;
  };

  return (
    <Layout title="Decision Timeline" subtitle="Track the history and impact of your strategic choices">
      <div className="max-w-3xl mx-auto py-8">
        
        {!datasetId ? (
          <div className="text-center p-12 bg-slate-900 border border-slate-800 rounded-xl text-slate-400">
            Please select a dataset to view its decision timeline.
          </div>
        ) : loading ? (
          <div className="flex justify-center p-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div></div>
        ) : events.length === 0 ? (
          <div className="text-center p-12 bg-slate-900 border border-slate-800 rounded-xl text-slate-400">
             <Clock size={48} className="mx-auto mb-4 opacity-20" />
             <p>No timeline events recorded yet. Events are automatically generated when anomalies are detected or recommendations are actioned.</p>
          </div>
        ) : (
          <div className="relative border-l border-slate-700 ml-3 md:ml-6 space-y-12 pb-12">
            {events.map((evt, idx) => (
              <motion.div 
                key={evt.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="relative pl-8 md:pl-12"
              >
                {/* Timeline Dot/Icon */}
                <div className="absolute -left-[12px] md:-left-[12px] top-1">
                   {getEventIcon(evt.eventType, evt.status)}
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
                   <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-mono text-slate-500">{new Date(evt.date).toLocaleString()}</span>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-800 px-2 py-1 rounded">{evt.eventType.replace('_', ' ')}</span>
                   </div>
                   <p className="text-slate-200 text-lg">{evt.description}</p>
                   {evt.impact && (
                     <p className="mt-3 text-sm font-medium text-emerald-400">Impact: {evt.impact}</p>
                   )}
                </div>
              </motion.div>
            ))}
          </div>
        )}

      </div>
    </Layout>
  );
}
