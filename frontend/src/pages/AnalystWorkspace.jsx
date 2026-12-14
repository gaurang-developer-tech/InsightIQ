import { useState, useEffect } from 'react';
import { Database, Table as TableIcon, Code, Save, Play, Search, AlertCircle, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import api from '../lib/api';

export default function AnalystWorkspace() {
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;
  
  const [activeTab, setActiveTab] = useState('sql'); // sql, correlation, dictionary
  
  // SQL State
  const [query, setQuery] = useState('SELECT product_category, SUM(amount) as revenue FROM sales_data GROUP BY 1 ORDER BY 2 DESC LIMIT 10;');
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlResult, setSqlResult] = useState(null);
  const [sqlError, setSqlError] = useState(null);
  const [savedQueries, setSavedQueries] = useState([
    { name: 'Top 10 Categories', q: 'SELECT product_category, SUM(amount) as revenue FROM sales_data GROUP BY 1 ORDER BY 2 DESC LIMIT 10;' },
    { name: 'Daily Revenue', q: "SELECT date_trunc('day', date) as d, SUM(amount) FROM sales_data GROUP BY 1 ORDER BY 1 DESC LIMIT 30;" },
  ]);

  // Dictionary & Correlation State
  const [stats, setStats] = useState(null);
  
  useEffect(() => {
    if (datasetId) {
      api.get(`/api/v1/analytics/system?datasetId=${datasetId}`) // Contains columnStats and correlationMatrix
         .then(res => setStats(res.data.data));
    }
  }, [datasetId]);

  const handleRunSQL = async () => {
    if (!datasetId) return;
    setSqlLoading(true);
    setSqlError(null);
    setSqlResult(null);
    try {
      // Re-using the /ask endpoint but using a trick. Since /ask requires Natural Language, 
      // we might just send the SQL as a prompt: "Run exactly this SQL: <query>"
      // Actually, for a real app, a dedicated /sql endpoint is safer, but we can simulate it here via /ask
      const res = await api.post('/api/v1/analytics/ask', {
        datasetId,
        question: `I am an analyst. Execute exactly this SQL query without modifying it, and return the table data: ${query}`
      });
      setSqlResult(res.data.data);
    } catch (err) {
      setSqlError(err.response?.data?.message || err.message);
    } finally {
      setSqlLoading(false);
    }
  };

  const handleSaveQuery = () => {
    const name = prompt("Enter a name for this saved query:");
    if (name) {
      setSavedQueries([...savedQueries, { name, q: query }]);
    }
  };

  return (
    <Layout title="Analyst Workspace" subtitle="Advanced EDA and SQL Sandbox">
      
      {/* Tabs */}
      <div className="flex gap-4 border-b border-slate-800 mb-6 pb-2">
        <button 
          onClick={() => setActiveTab('sql')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'sql' ? 'bg-blue-500/10 text-blue-400' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <Code size={16} /> SQL Sandbox
        </button>
        <button 
          onClick={() => setActiveTab('correlation')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'correlation' ? 'bg-blue-500/10 text-blue-400' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <Database size={16} /> Correlation Matrix
        </button>
        <button 
          onClick={() => setActiveTab('dictionary')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'dictionary' ? 'bg-blue-500/10 text-blue-400' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <TableIcon size={16} /> Data Dictionary
        </button>
      </div>

      {!datasetId ? (
         <div className="p-4 bg-amber-500/10 text-amber-500 rounded-xl flex items-center gap-2">
            <AlertCircle size={18} /> Please select a dataset in the TopBar to use the workspace.
         </div>
      ) : (
        <>
          {activeTab === 'sql' && (
            <motion.div initial={{opacity:0}} animate={{opacity:1}} className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Saved Queries */}
              <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">Saved Queries</h4>
                <div className="space-y-2">
                  {savedQueries.map((sq, i) => (
                    <button 
                      key={i}
                      onClick={() => setQuery(sq.q)}
                      className="w-full text-left p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-all"
                    >
                      <p className="text-sm font-medium text-blue-400">{sq.name}</p>
                      <p className="text-xs text-slate-500 truncate mt-1 font-mono">{sq.q}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Editor & Results */}
              <div className="lg:col-span-3 space-y-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                    <span className="text-xs font-mono text-slate-500">PostgreSQL Editor</span>
                    <div className="flex gap-2">
                      <button onClick={handleSaveQuery} className="text-slate-400 hover:text-white px-3 py-1 rounded text-xs flex items-center gap-1 transition-colors">
                        <Save size={14} /> Save
                      </button>
                      <button onClick={handleRunSQL} disabled={sqlLoading} className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-md text-xs font-bold flex items-center gap-1 transition-colors">
                        {sqlLoading ? <Sparkles size={14} className="animate-pulse" /> : <Play size={14} />} 
                        {sqlLoading ? 'Executing...' : 'Run Query'}
                      </button>
                    </div>
                  </div>
                  <textarea 
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    className="w-full h-32 bg-slate-900 text-green-400 font-mono text-sm p-4 focus:outline-none resize-y"
                    spellCheck="false"
                  />
                </div>

                {/* Results Table */}
                {sqlError && (
                  <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-sm font-mono whitespace-pre-wrap">
                    {sqlError}
                  </div>
                )}
                
                {sqlResult && sqlResult.data && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                     <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-950 border-b border-slate-800">
                              {Object.keys(sqlResult.data[0] || {}).map((key) => (
                                <th key={key} className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap">{key}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/50">
                            {sqlResult.data.map((row, i) => (
                              <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                                {Object.values(row).map((val, j) => (
                                  <td key={j} className="py-3 px-4 text-sm text-slate-300 font-mono">{String(val)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                     </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'correlation' && (() => {
            const corrData = stats?.correlationMatrix?.columns
              ? stats.correlationMatrix
              : stats?.correlationMatrix?.matrixData;
            return (
            <motion.div initial={{opacity:0}} animate={{opacity:1}} className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-center min-h-[400px]">
               {/* Simplified correlation display */}
               {corrData?.columns ? (
                  <div className="overflow-x-auto w-full">
                    <table className="w-full text-center border-collapse">
                      <thead>
                        <tr>
                          <th className="p-2 border-b border-slate-800"></th>
                          {corrData.columns.map(c => <th key={c} className="p-2 border-b border-slate-800 text-xs text-slate-400">{c}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {corrData.matrix.map((row, i) => (
                          <tr key={i}>
                            <td className="p-2 border-b border-slate-800 text-xs text-slate-400 text-left font-medium">{corrData.columns[i]}</td>
                            {row.map((val, j) => {
                              const opacity = Math.abs(val);
                              const color = val > 0 ? `rgba(16, 185, 129, ${opacity})` : `rgba(244, 63, 94, ${opacity})`;
                              return (
                                <td key={j} className="p-3 border border-slate-800 font-mono text-xs font-bold" style={{ backgroundColor: val === 1 ? 'transparent' : color, color: val === 1 ? '#94a3b8' : 'white' }}>
                                  {val.toFixed(2)}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
               ) : <p className="text-slate-500">Correlation Matrix not generated for this dataset.</p>}
            </motion.div>
            );
          })()}

          {activeTab === 'dictionary' && (
            <motion.div initial={{opacity:0}} animate={{opacity:1}} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
               {stats?.columnStats ? (
                 <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-950 border-b border-slate-800">
                      <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Column</th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Type</th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Nulls</th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Uniques</th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Sample / Stats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {stats.columnStats.map((col, i) => (
                      <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 text-sm font-medium text-blue-400 font-mono">{col.columnName}</td>
                        <td className="py-3 px-4 text-xs text-slate-400"><span className="px-2 py-1 rounded bg-slate-800">{col.dtype}</span></td>
                        <td className="py-3 px-4 text-sm text-slate-300">{col.nullPct.toFixed(1)}%</td>
                        <td className="py-3 px-4 text-sm text-slate-300">{col.uniqueCount.toLocaleString()}</td>
                        <td className="py-3 px-4 text-xs text-slate-400 truncate max-w-[200px]">
                           {col.dtype === 'numeric' 
                              ? `Min: ${col.minVal?.toFixed(1)} | Max: ${col.maxVal?.toFixed(1)} | Mean: ${col.meanVal?.toFixed(1)}` 
                              : (col.topValues ? Object.keys(col.topValues).slice(0,3).join(', ') : 'N/A')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                 </table>
               ) : <p className="text-slate-500 p-6 text-center">Data dictionary not available.</p>}
            </motion.div>
          )}
        </>
      )}
    </Layout>
  );
}
