import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp, AlertTriangle, Lightbulb, ArrowRight,
  DollarSign, Activity, FileDown, Loader2,
  CheckCircle2, FileText, Sparkles, BarChart3,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import { useDatasets } from '../hooks/useAnalytics';
import api from '../lib/api';

// ─── Download Button Component ────────────────────────────────────────────────
function DownloadReportButton({ datasetId, datasetName }) {
  const [status, setStatus] = useState('idle'); // idle | loading | success

  const handleDownload = async () => {
    if (!datasetId || status === 'loading') return;

    setStatus('loading');
    const toastId = toast.loading('Generating your executive report…', {
      style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' },
      icon: '📊',
    });

    try {
      const res = await api.post(
        `/api/v1/analytics/report`,
        {},
        {
          params: {
            datasetId,
            datasetName: datasetName || 'Sales Dataset',
          },
          responseType: 'blob',
          timeout: 150_000, // 2.5-min timeout to tolerate Render cold starts
        }
      );

      // Validate it's actually a PDF (not an error JSON blob)
      const contentType = res.headers['content-type'] || '';
      if (!contentType.includes('application/pdf')) {
        // Try to read error text from blob
        const text = await res.data.text();
        throw new Error(text || 'Unexpected response type from server.');
      }

      // Build download URL and trigger browser save
      const blobUrl = URL.createObjectURL(
        new Blob([res.data], { type: 'application/pdf' })
      );
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = `InsightIQ_Executive_Summary_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      setStatus('success');
      toast.success('Report downloaded successfully!', {
        id: toastId,
        duration: 4000,
        style: { background: '#052e16', color: '#86efac', border: '1px solid #166534' },
        icon: '✅',
      });

      // Reset button after 3 seconds
      setTimeout(() => setStatus('idle'), 3000);
    } catch (err) {
      setStatus('idle');

      let msg = 'Failed to generate report.';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) msg = parsed.message;
        } catch {
          // fallback below
        }
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      } else if (err.response?.status === 404) {
        msg = 'Dataset not found. Please select a valid dataset.';
      } else if (err.response?.status === 422) {
        msg = 'No dataset selected. Choose one from the top bar.';
      } else if (err.code === 'ERR_NETWORK' || err.code === 'ECONNREFUSED') {
        msg = 'Cannot reach the AI engine. Make sure the Python service is running.';
      } else if (err.friendlyMessage || err.message) {
        msg = err.friendlyMessage || err.message;
      }

      toast.error(msg, {
        id: toastId,
        duration: 5000,
        style: { background: '#1e293b', color: '#fca5a5', border: '1px solid #7f1d1d' },
      });
    }
  };

  // ── Button states ──────────────────────────────────────────────
  const states = {
    idle: {
      label: 'Download PDF Report',
      icon: <FileDown size={16} />,
      cls: 'bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 shadow-lg shadow-indigo-900/40 hover:shadow-indigo-800/60',
    },
    loading: {
      label: 'Generating Report…',
      icon: <Loader2 size={16} className="animate-spin" />,
      cls: 'bg-indigo-700 cursor-wait shadow-lg shadow-indigo-900/40',
    },
    success: {
      label: 'Downloaded!',
      icon: <CheckCircle2 size={16} />,
      cls: 'bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-lg shadow-emerald-900/40',
    },
  };

  const current = states[status];

  return (
    <motion.button
      id="download-report-btn"
      onClick={handleDownload}
      disabled={!datasetId || status === 'loading'}
      whileHover={status === 'idle' ? { scale: 1.02 } : undefined}
      whileTap={status === 'idle' ? { scale: 0.97 } : undefined}
      transition={{ duration: 0.15 }}
      className={`
        relative flex items-center gap-2.5 px-5 py-3 rounded-xl
        text-sm font-semibold text-white select-none
        transition-all duration-300 ease-out
        disabled:opacity-50 disabled:cursor-not-allowed
        ${current.cls}
      `}
    >
      {/* Shimmer overlay while loading */}
      {status === 'loading' && (
        <span
          className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none"
          aria-hidden
        >
          <span
            className="absolute inset-0 translate-x-[-100%] animate-[shimmer-sweep_1.6s_infinite]
              bg-gradient-to-r from-transparent via-white/10 to-transparent"
          />
        </span>
      )}

      <AnimatePresence mode="wait">
        <motion.span
          key={status}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="flex items-center gap-2.5"
        >
          {current.icon}
          {current.label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

// ─── Report Metadata Banner ───────────────────────────────────────────────────
function ReportBanner({ datasetId, datasetName }) {
  const features = [
    { icon: BarChart3,  label: 'Revenue & Profit Charts' },
    { icon: Sparkles,   label: 'AI Anomaly Detection'    },
    { icon: FileText,   label: 'KPI Summary Page'        },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="card p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        {/* Left: description */}
        <div className="flex items-start gap-4">
          <div className="shrink-0 w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600
            flex items-center justify-center shadow-lg shadow-indigo-900/40">
            <FileText size={20} className="text-white" />
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm leading-tight mb-1">
              Executive Sales Summary
            </h3>
            <p className="text-slate-400 text-xs leading-relaxed max-w-sm">
              A professionally formatted 2-page PDF with KPIs, Matplotlib charts,
              and AI-detected anomalies — generated in real time from your dataset.
            </p>
          </div>
        </div>

        {/* Right: feature chips + button */}
        <div className="flex flex-col items-end gap-3">
          <div className="flex flex-wrap justify-end gap-2">
            {features.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full
                  bg-slate-800 border border-slate-700 text-xs text-slate-300"
              >
                <Icon size={11} className="text-indigo-400" />
                {label}
              </span>
            ))}
          </div>
          <DownloadReportButton datasetId={datasetId} datasetName={datasetName} />
        </div>
      </div>

      {/* Progress bar shown when no dataset selected */}
      {!datasetId && (
        <p className="mt-4 text-xs text-amber-400 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Select a dataset from the top bar to enable report generation.
        </p>
      )}
    </motion.div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ExecutiveStory() {
  const { appliedFilters } = useFilters();
  const { data: datasetsData } = useDatasets();
  const datasetId = appliedFilters.datasetId;
  const selectedDataset = (datasetsData?.datasets || []).find((d) => d.id === datasetId);

  const [insightsResponse, setInsightsResponse] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!datasetId) return;
    setLoading(true);
    setInsightsResponse(null);
    api
      .get(`/api/v1/insights/${datasetId}`)
      .then((res) => setInsightsResponse(res.data.data))
      .catch(() => {}) // global handler in api.js already toasts errors
      .finally(() => setLoading(false));
  }, [datasetId]);

  // ── Empty state ──────────────────────────────────────────────────
  if (!datasetId) {
    return (
      <Layout title="Executive Narrative" subtitle="A generated story of your business performance">
        <div className="max-w-4xl mx-auto space-y-8 pb-16">
          <ReportBanner datasetId={null} />
          <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500 gap-3">
            <Activity size={44} className="opacity-20" />
            <p className="text-sm">Select a dataset to generate the executive story.</p>
          </div>
        </div>
      </Layout>
    );
  }

  // ── Loading state ────────────────────────────────────────────────
  if (loading) {
    return (
      <Layout title="Executive Narrative" subtitle="A generated story of your business performance">
        <div className="max-w-4xl mx-auto space-y-8 pb-16">
          <ReportBanner datasetId={datasetId} datasetName={selectedDataset?.name} />
          <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500 gap-3">
            <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            <p className="text-sm">Synthesizing business narrative…</p>
          </div>
        </div>
      </Layout>
    );
  }

  const insightsMap      = insightsResponse?.insights || {};
  const executiveSummary = insightsMap.EXECUTIVE_SUMMARY?.data || {};
  const growth           = insightsMap.GROWTH_RATE?.data        || {};
  const rootCause        = insightsMap.ROOT_CAUSE?.data          || {};

  return (
    <Layout title="Executive Narrative" subtitle="A generated story of your business performance">
      <div className="max-w-4xl mx-auto space-y-12 pb-16">

        {/* ── Download Banner ─────────────────────────────────────── */}
        <ReportBanner datasetId={datasetId} datasetName={selectedDataset?.name} />

        {/* ── Step 1: Overall Revenue Performance ─────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative pl-12 border-l-2 border-blue-500/30 pb-12"
        >
          <div className="absolute -left-[21px] top-0 bg-slate-950 p-2 rounded-full border-2 border-blue-500">
            <DollarSign size={20} className="text-blue-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Overall Revenue Performance</h2>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-xl">
            <p className="text-xl text-slate-300 leading-relaxed">
              For the selected period, overall revenue experienced an average month-over-month
              growth of{' '}
              <span className={`font-bold ${growth.avgMomGrowthPct > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {growth.avgMomGrowthPct?.toFixed(1) ?? 0}%
              </span>
              . Year-over-year, the business grew by{' '}
              <span className="text-white font-bold">{growth.avgYoyGrowthPct?.toFixed(1) ?? 0}%</span>.
            </p>
            <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
              <Lightbulb className="text-blue-400 mt-1 flex-shrink-0" size={20} />
              <p className="text-sm text-blue-200">
                This growth rate is considered{' '}
                <span className="font-bold">
                  {growth.avgYoyGrowthPct > 10 ? 'strong' : growth.avgYoyGrowthPct > 0 ? 'stable' : 'concerning'}
                </span>.{' '}
                {growth.avgYoyGrowthPct > 10
                  ? 'The primary objective is to maintain this momentum without sacrificing profit margins.'
                  : 'Immediate intervention is required to reverse the downward trend.'}
              </p>
            </div>
          </div>
        </motion.div>

        {/* ── Step 2: Root Cause / Risks ───────────────────────────── */}
        {rootCause.status === 'decline_analyzed' && rootCause.likelyCauses?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="relative pl-12 border-l-2 border-rose-500/30 pb-12"
          >
            <div className="absolute -left-[21px] top-0 bg-slate-950 p-2 rounded-full border-2 border-rose-500">
              <AlertTriangle size={20} className="text-rose-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-4">What Drove The Decline?</h2>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-xl">
              <p className="text-xl text-slate-300 leading-relaxed">
                An automated variance analysis detected that{' '}
                <span className="text-white font-bold">{rootCause.likelyCauses[0].description}</span>{' '}
                was the primary driver for recent revenue compression.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-800 rounded-lg">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Impacted Factor</p>
                  <p className="text-lg font-mono text-white">{rootCause.likelyCauses[0].factor}</p>
                </div>
                <div className="p-4 bg-slate-800 rounded-lg">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Specific Entity</p>
                  <p className="text-lg font-mono text-rose-400">{rootCause.likelyCauses[0].entity}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Step 3: Strategic Recommendations ───────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="relative pl-12 border-l-2 border-emerald-500/30"
        >
          <div className="absolute -left-[21px] top-0 bg-slate-950 p-2 rounded-full border-2 border-emerald-500">
            <TrendingUp size={20} className="text-emerald-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Strategic Recommendations</h2>
          <div className="space-y-4">
            {executiveSummary.structuredRecommendations?.map((rec, idx) => (
              <div
                key={idx}
                className="bg-slate-900 border border-emerald-500/30 rounded-xl p-6 shadow-xl flex items-start gap-4"
              >
                <div className="mt-1 shrink-0">
                  <ArrowRight className="text-emerald-500" size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded
                        ${rec.priority === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400'
                          : rec.priority === 'HIGH'   ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-emerald-500/20 text-emerald-400'}`}
                    >
                      {rec.priority} PRIORITY
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      Confidence: {(rec.confidenceScore * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-lg text-white font-medium mb-3">{rec.description}</p>
                  {rec.evidence && (
                    <div className="p-3 bg-slate-800 rounded text-sm border-l-4 border-slate-600">
                      <span className="text-slate-400 font-semibold uppercase text-xs block mb-1">Evidence</span>
                      <code className="text-slate-300 bg-slate-950 px-2 py-1 rounded">
                        {JSON.stringify(rec.evidence)
                          .replace(/["{}\[\]]/g, '')
                          .replace(/:/g, ': ')
                          .replace(/,/g, '  ·  ')}
                      </code>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {(!executiveSummary.structuredRecommendations ||
              executiveSummary.structuredRecommendations.length === 0) && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400">
                No critical strategic recommendations generated for this period.
              </div>
            )}
          </div>
        </motion.div>

      </div>
    </Layout>
  );
}
