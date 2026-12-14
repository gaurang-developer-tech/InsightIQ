import React, { useState } from 'react';
import Layout from '../components/layout/Layout';
import { useDatasets } from '../hooks/useAnalytics';
import { Trash2, Database, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import SampleDatasetsPanel from '../components/SampleDatasetsPanel';

export default function DataManagement() {
  const { data, loading, refetch } = useDatasets();
  const [isDeleting, setIsDeleting] = useState(false);

  const datasets = data?.datasets || [];

  React.useEffect(() => {
    const hasPending = datasets.some(d => !['COMPLETED', 'FAILED'].includes(d.status));
    if (hasPending) {
      const timer = setInterval(() => {
        refetch();
      }, 3000);
      return () => clearInterval(timer);
    }
  }, [datasets, refetch]);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'COMPLETED': return <CheckCircle size={16} className="text-emerald-500" />;
      case 'FAILED': return <AlertCircle size={16} className="text-rose-500" />;
      default: return <Clock size={16} className="text-amber-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'COMPLETED': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'FAILED': return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
      default: return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this dataset? This action cannot be undone.')) return;
    
    setIsDeleting(true);
    try {
      await api.delete(`/api/v1/datasets/${id}`);
      api.clearCache('/api/v1/datasets');
      toast.success('Dataset deleted successfully');
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete dataset');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Layout title="Data Management" subtitle="Track and manage all your uploaded datasets">
      <div className="p-6 max-w-6xl mx-auto w-full space-y-6">
        
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Database size={18} className="text-blue-400" />
              Your Datasets
            </h2>
            <div className="text-sm text-slate-400">
              Total: {datasets.length}
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-800/50 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-medium">Dataset Name</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th className="px-4 py-3 font-medium">Upload Date</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Loading datasets...
                    </td>
                  </tr>
                ) : datasets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No datasets found. Go to Upload Data to add one.
                    </td>
                  </tr>
                ) : (
                  datasets.map((dataset) => (
                    <tr key={dataset.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-200">{dataset.name}</div>
                        <div className="text-xs text-slate-500">{dataset.fileName}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(dataset.status)}`}>
                          {getStatusIcon(dataset.status)}
                          {dataset.status}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {(dataset.fileSize / 1024 / 1024).toFixed(2)} MB
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(dataset.uploadedAt).toLocaleDateString()} {new Date(dataset.uploadedAt).toLocaleTimeString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDelete(dataset.id)}
                          disabled={isDeleting}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors disabled:opacity-50"
                          title="Delete Dataset"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <SampleDatasetsPanel />
      </div>
    </Layout>
  );
}
