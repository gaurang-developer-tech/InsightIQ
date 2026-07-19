import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import Layout from '../components/layout/Layout';
import ChartCard from '../components/ui/ChartCard';
import { PageSkeleton } from '../components/ui/LoadingState';
import { useTopProducts } from '../hooks/useAnalytics';
import { productsInsight, paretoInsight } from '../lib/insights';
import { useMemo } from 'react';

const COLORS = ['#3b82f6', '#14b8a6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#6366f1', '#f43f5e', '#84cc16'];

export default function ProductAnalytics() {
  // Fetch more for pareto analysis, but display top 10 in chart
  const { data: allProducts, loading } = useTopProducts(100); 

  const top10 = useMemo(() => allProducts?.slice(0, 10) || [], [allProducts]);
  
  const prInsight = useMemo(() => productsInsight(top10), [top10]);
  const pInsight  = useMemo(() => paretoInsight(allProducts), [allProducts]);

  if (loading) return <Layout title="Product Analytics"><PageSkeleton /></Layout>;

  return (
    <Layout title="Product Analytics" subtitle="Product performance and portfolio concentration">
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        {/* Top 10 Products (Horizontal Bar) */}
        <ChartCard title="Top 10 Products by Revenue" insight={prInsight} index={0}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={top10} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tickFormatter={(v) => `$${v/1000}k`} tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis dataKey="name" type="category" width={150} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#1e293b' }} formatter={(v) => `$${v.toLocaleString()}`} />
              <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                {top10.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* ABC / Pareto Classification Table */}
        <ChartCard title="ABC Product Classification (Pareto Analysis)" insight={pInsight} index={1}>
          <div className="flex flex-col h-full justify-between">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="text-xs text-slate-500 uppercase bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Class</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-800 hover:bg-slate-800/30">
                    <td className="px-4 py-4"><span className="badge-a">A Items</span></td>
                    <td className="px-4 py-4 text-xs">Top 20% of products driving ~80% of revenue. (High velocity)</td>
                    <td className="px-4 py-4 text-xs text-emerald-400">Never stock out. Prioritise.</td>
                  </tr>
                  <tr className="border-b border-slate-800 hover:bg-slate-800/30">
                    <td className="px-4 py-4"><span className="badge-b">B Items</span></td>
                    <td className="px-4 py-4 text-xs">Next 30% of products driving ~15% of revenue. (Stable)</td>
                    <td className="px-4 py-4 text-xs text-amber-400">Standard inventory control.</td>
                  </tr>
                  <tr className="border-b border-slate-800 hover:bg-slate-800/30">
                    <td className="px-4 py-4"><span className="badge-c">C Items</span></td>
                    <td className="px-4 py-4 text-xs">Bottom 50% of products driving ~5% of revenue. (Slow movers)</td>
                    <td className="px-4 py-4 text-xs text-rose-400">Reduce stock. Consider delisting.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div className="mt-4 p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/10 text-xs text-emerald-200 leading-relaxed">
              <strong>Pareto Principle (80/20 Rule):</strong> In many businesses, a small fraction of the product portfolio generates the vast majority of sales. The insight panel below analyzes your actual data to confirm if this holds true.
            </div>
          </div>
        </ChartCard>
      </div>

    </Layout>
  );
}
