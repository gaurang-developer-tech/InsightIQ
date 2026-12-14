import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';

export default function SampleDatasetsPanel() {
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/api/v1/datasets/samples')
      .then((res) => {
        if (active) setSamples(res.data?.data?.samples || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async (sample) => {
    setDownloading(sample.filename);
    try {
      const res = await api.get(
        `/api/v1/datasets/samples/${encodeURIComponent(sample.filename)}`,
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', sample.filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast.success(`Downloaded ${sample.filename}`);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Failed to download sample CSV');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-emerald-400" />
            Sample Datasets
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Download any realistic CSV below to test manual file uploads and ETL processing.
          </p>
        </div>
        <span className="text-xs text-slate-500">{samples.length} ready</span>
      </div>

      {loading ? (
        <div className="p-6 text-center text-sm text-slate-500">Loading sample datasets...</div>
      ) : samples.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500">No sample datasets available.</div>
      ) : (
        <div className="divide-y divide-slate-800/60">
          {samples.map((sample) => (
            <div
              key={sample.filename}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/20 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-slate-100">{sample.name}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    {sample.category}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{sample.description}</p>
                <p className="text-[11px] font-mono text-slate-500 mt-1">
                  {sample.filename} · {sample.rowCount} rows · {(sample.fileSize / 1024).toFixed(1)} KB
                </p>
              </div>

              <button
                type="button"
                disabled={downloading === sample.filename}
                onClick={() => handleDownload(sample)}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50"
              >
                {downloading === sample.filename ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} className="text-emerald-400" />
                )}
                <span>Download CSV</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
