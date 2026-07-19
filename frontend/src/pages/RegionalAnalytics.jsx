import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ScatterChart, Scatter, ZAxis } from 'recharts';
import Layout from '../components/layout/Layout';
import ChartCard from '../components/ui/ChartCard';
import { PageSkeleton } from '../components/ui/LoadingState';
import { useInsights } from '../hooks/useAnalytics';
import { useFilters } from '../contexts/FilterContext';
import { regionalPerfInsight } from '../lib/insights';
import { useMemo } from 'react';

const COLORS = ['#3b82f6', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#10b981', '#06b6d4', '#6366f1'];

export default function RegionalAnalytics() {
  const { appliedFilters } = useFilters();
  const { data: insightsData, loading } = useInsights(appliedFilters.datasetId);

  const regionData = insightsData?.insights?.REGIONAL_PERF?.data;
  const rInsight = useMemo(() => regionalPerfInsight(regionData), [regionData]);

  if (loading) return <Layout title="Regional Analytics"><PageSkeleton /></Layout>;

  return (
    <Layout title="Regional Analytics" subtitle="Geographic performance and expansion opportunities">
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        {/* Regional Revenue Ranking */}
        <ChartCard title="Regional Revenue Ranking" insight={rInsight} index={0}>
          {regionData ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionData} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `$${v/1000}k`} tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis dataKey="region" type="category" width={100} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: '#1e293b' }} formatter={(v) => `$${v.toLocaleString()}`} />
                <Bar dataKey="total_revenue" name="Revenue" radius={[0, 4, 4, 0]}>
                  {regionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500 text-sm">
              Select a dataset to view regional performance.
            </div>
          )}
        </ChartCard>

        {/* Region Performance Table */}
        <ChartCard title="Regional Profitability & Growth Potential" index={1}>
          {regionData ? (
            <div className="overflow-x-auto h-full">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="text-xs text-slate-500 uppercase bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Region</th>
                    <th className="px-4 py-3">Total Rev</th>
                    <th className="px-4 py-3">Rev Share</th>
                    <th className="px-4 py-3 rounded-tr-lg">Avg Order</th>
                  </tr>
                </thead>
                <tbody>
                  {regionData.map((r, i) => (
                    <tr key={i} className="border-b border-slate-800 last:border-0 hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-medium text-white flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        {r.region}
                      </td>
                      <td className="px-4 py-3">${(r.total_revenue / 1000).toFixed(1)}k</td>
                      <td className="px-4 py-3">{r.revenue_share_pct.toFixed(1)}%</td>
                      <td className="px-4 py-3">${(r.total_revenue / (r.order_count || 1)).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500 text-sm">
              Select a dataset to view regional breakdown.
            </div>
          )}
        </ChartCard>
      </div>

    </Layout>
  );
}
