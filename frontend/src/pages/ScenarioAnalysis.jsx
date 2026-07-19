import { useState } from 'react';
import { Play, TrendingUp, TrendingDown, Activity, DollarSign, Percent, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import api from '../lib/api';

export default function ScenarioAnalysis() {
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  
  const [params, setParams] = useState({
    price_adjustment_pct: 5,
    discount_adjustment_pct: -2,
    advertising_spend_increase: 10000,
    demand_elasticity: -1.5,
    new_products_launched: 0,
    new_regions_entered: 0,
    new_sales_staff: 0
  });

  const handleSimulate = async () => {
    if (!datasetId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/api/v1/analytics/scenario', {
        datasetId,
        ...params
      });
      setResult(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);
  const formatPct = (val) => `${val > 0 ? '+' : ''}${val.toFixed(2)}%`;

  return (
    <Layout title="Scenario Analysis" subtitle="Simulate business decisions and predict financial impacts">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Controls Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Activity className="text-blue-500" size={20} /> Simulation Parameters
            </h3>
            
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label className="text-slate-300">Price Adjustment</label>
                  <span className="text-blue-400 font-mono">{params.price_adjustment_pct > 0 ? '+' : ''}{params.price_adjustment_pct}%</span>
                </div>
                <input 
                  type="range" min="-20" max="20" step="1" 
                  value={params.price_adjustment_pct}
                  onChange={(e) => setParams({...params, price_adjustment_pct: parseFloat(e.target.value)})}
                  className="w-full accent-blue-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label className="text-slate-300">Discount Adjustment</label>
                  <span className="text-blue-400 font-mono">{params.discount_adjustment_pct > 0 ? '+' : ''}{params.discount_adjustment_pct}%</span>
                </div>
                <input 
                  type="range" min="-10" max="10" step="0.5" 
                  value={params.discount_adjustment_pct}
                  onChange={(e) => setParams({...params, discount_adjustment_pct: parseFloat(e.target.value)})}
                  className="w-full accent-blue-500"
                />
                <p className="text-xs text-slate-500 mt-1">Absolute change to average discount rate</p>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label className="text-slate-300">Advertising Spend Increase</label>
                  <span className="text-blue-400 font-mono">${params.advertising_spend_increase.toLocaleString()}</span>
                </div>
                <input 
                  type="range" min="0" max="100000" step="5000" 
                  value={params.advertising_spend_increase}
                  onChange={(e) => setParams({...params, advertising_spend_increase: parseFloat(e.target.value)})}
                  className="w-full accent-blue-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label className="text-slate-300">Price Elasticity of Demand</label>
                  <span className="text-rose-400 font-mono">{params.demand_elasticity}</span>
                </div>
                <input 
                  type="range" min="-3" max="0" step="0.1" 
                  value={params.demand_elasticity}
                  onChange={(e) => setParams({...params, demand_elasticity: parseFloat(e.target.value)})}
                  className="w-full accent-rose-500"
                />
                <p className="text-xs text-slate-500 mt-1">How sensitive customers are to price changes. -1.5 means a 10% price hike reduces volume by 15%.</p>
              </div>

              {/* Advanced Enterprise Inputs */}
              <div className="pt-4 border-t border-slate-800 space-y-4">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Enterprise Growth Inputs</h4>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <label className="text-slate-300">New Products Launched</label>
                    <span className="text-emerald-400 font-mono">{params.new_products_launched}</span>
                  </div>
                  <input 
                    type="range" min="0" max="20" step="1" 
                    value={params.new_products_launched}
                    onChange={(e) => setParams({...params, new_products_launched: parseInt(e.target.value)})}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <label className="text-slate-300">New Regions Entered</label>
                    <span className="text-emerald-400 font-mono">{params.new_regions_entered}</span>
                  </div>
                  <input 
                    type="range" min="0" max="5" step="1" 
                    value={params.new_regions_entered}
                    onChange={(e) => setParams({...params, new_regions_entered: parseInt(e.target.value)})}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <label className="text-slate-300">New Sales Staff Hired</label>
                    <span className="text-emerald-400 font-mono">{params.new_sales_staff}</span>
                  </div>
                  <input 
                    type="range" min="0" max="50" step="1" 
                    value={params.new_sales_staff}
                    onChange={(e) => setParams({...params, new_sales_staff: parseInt(e.target.value)})}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>

              <button
                onClick={handleSimulate}
                disabled={!datasetId || loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {loading ? <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Play size={18} />}
                Run Simulation
              </button>

              {!datasetId && (
                <p className="text-sm text-amber-500 flex items-center gap-1 mt-2">
                  <AlertCircle size={14} /> Please select a dataset first.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-8">
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl mb-6">
              {error}
            </div>
          )}

          {!result && !loading && !error && (
            <div className="h-full bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center p-12 text-center text-slate-500">
              <Activity size={48} className="mb-4 opacity-20" />
              <h2 className="text-xl font-semibold text-slate-300 mb-2">Awaiting Simulation Parameters</h2>
              <p className="max-w-md">Adjust the levers on the left and click "Run Simulation" to see the projected impact on revenue and profitability based on the last 90 days of data.</p>
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              
              {/* Executive Summary */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
                <div className={`absolute top-0 right-0 w-2 h-full ${result.deltas.profit > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <h3 className="text-lg font-semibold text-white mb-3">AI Executive Summary</h3>
                <div className="prose prose-invert max-w-none">
                   <p className="text-slate-300 leading-relaxed text-lg" dangerouslySetInnerHTML={{__html: result.explanation.replace(/\*\*(.*?)\*\*/g, '<span class="text-white font-bold">$1</span>')}} />
                </div>
              </div>

              {/* KPI Deltas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <p className="text-sm text-slate-400 font-medium">Projected Revenue</p>
                      <h4 className="text-2xl font-bold text-white mt-1">{formatCurrency(result.simulated.revenue)}</h4>
                    </div>
                    <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400">
                      <DollarSign size={20} />
                    </div>
                  </div>
                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                     <span className="text-sm text-slate-500">vs Baseline</span>
                     <span className={`text-sm font-semibold flex items-center gap-1 ${result.deltas.revenue >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {result.deltas.revenue >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {formatCurrency(Math.abs(result.deltas.revenue))}
                     </span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <p className="text-sm text-slate-400 font-medium">Projected Profit</p>
                      <h4 className="text-2xl font-bold text-white mt-1">{formatCurrency(result.simulated.profit)}</h4>
                    </div>
                    <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400">
                      <TrendingUp size={20} />
                    </div>
                  </div>
                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                     <span className="text-sm text-slate-500">vs Baseline</span>
                     <span className={`text-sm font-semibold flex items-center gap-1 ${result.deltas.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {result.deltas.profit >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {formatCurrency(Math.abs(result.deltas.profit))}
                     </span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <p className="text-sm text-slate-400 font-medium">Profit Margin</p>
                      <h4 className="text-2xl font-bold text-white mt-1">{result.simulated.marginPct.toFixed(1)}%</h4>
                    </div>
                    <div className="p-2 bg-purple-500/10 rounded-lg text-purple-400">
                      <Percent size={20} />
                    </div>
                  </div>
                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                     <span className="text-sm text-slate-500">vs Baseline</span>
                     <span className={`text-sm font-semibold flex items-center gap-1 ${result.deltas.marginPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {result.deltas.marginPct >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {Math.abs(result.deltas.marginPct).toFixed(1)} bps
                     </span>
                  </div>
                </div>

              </div>

            </motion.div>
          )}
        </div>
      </div>
    </Layout>
  );
}
