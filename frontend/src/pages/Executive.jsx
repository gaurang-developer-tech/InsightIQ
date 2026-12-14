import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, BarChart, Bar, ComposedChart, Area } from 'recharts';
import Layout from '../components/layout/Layout';
import KPICard from '../components/ui/KPICard';
import ChartCard from '../components/ui/ChartCard';
import { PageSkeleton } from '../components/ui/LoadingState';
import { useKPI, useTrends, useRevenue, useCategories, useForecast } from '../hooks/useAnalytics';
import { trendInsight, regionInsight, categoryInsight, forecastInsight } from '../lib/insights';
import { useMemo } from 'react';

const COLORS = ['#3b82f6', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#10b981'];

export default function Executive() {
  const { data: kpi, loading: kpiLoading } = useKPI();
  const { data: trends, loading: trendsLoading } = useTrends();
  const { data: revenue, loading: revLoading } = useRevenue();
  const { data: categories, loading: catLoading } = useCategories();
  const { data: forecast, loading: forecastLoading } = useForecast(30);

  const loading = kpiLoading || trendsLoading || revLoading || catLoading || forecastLoading;

  const tInsight = useMemo(() => trendInsight(trends), [trends]);
  const rInsight = useMemo(() => regionInsight(revenue), [revenue]);
  const cInsight = useMemo(() => categoryInsight(categories), [categories]);
  const fInsight = useMemo(() => forecastInsight(forecast), [forecast]);

  if (loading) return <Layout title="Executive Overview"><PageSkeleton /></Layout>;

  return (
    <Layout title="Executive Overview" subtitle="High-level business performance metrics">
      
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
        <KPICard label="Revenue" value={kpi?.totalRevenue} variant="revenue" trend={kpi?.revenueTrend} index={0} />
        <KPICard label="Profit" value={kpi?.totalProfit} variant="profit" trend={kpi?.profitTrend} index={1} />
        <KPICard label="Orders" value={kpi?.totalOrders} format="number" variant="orders" trend={kpi?.ordersTrend} index={2} />
        <KPICard label="Margin" value={kpi?.profitMarginPct} format="percent" variant="margin" index={3} />
        <KPICard label="AOV" value={kpi?.avgOrderValue} variant="aov" index={4} />
        <KPICard label="Customers" value={kpi?.uniqueCustomers} format="number" variant="customers" index={5} />
        <KPICard label="Growth (MoM)" value={kpi?.growth ?? 0} format="percent" variant="growth" index={6} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Revenue Trend */}
        <div className="xl:col-span-2">
          <ChartCard title="Revenue Trend" insight={tInsight} index={0}>
            <ResponsiveContainer width="99%" height={300}>
              <LineChart data={trends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `$${v/1000}k`} tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ stroke: '#334155', strokeWidth: 1 }} />
                <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: '#3b82f6', stroke: '#0f172a', strokeWidth: 2 }} />
                <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Revenue by Region */}
        <div className="xl:col-span-1">
          <ChartCard title="Revenue by Region" insight={rInsight} index={1}>
            <ResponsiveContainer width="99%" height={300}>
              <PieChart>
                <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                <Pie data={revenue} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={2} stroke="none">
                  {revenue?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {/* Custom Legend */}
            <div className="grid grid-cols-2 gap-2 mt-4">
              {revenue?.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-xs text-slate-300">{entry.name}</span>
                  <span className="text-xs font-semibold text-white ml-auto">{entry.sharePercent.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Category Performance */}
        <ChartCard title="Category Performance" insight={cInsight} index={2}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categories} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="category" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `$${v/1000}k`} tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#1e293b' }} />
              <Bar dataKey="total_sales" name="Sales" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="total_profit" name="Profit" fill="#14b8a6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 30-Day Forecast */}
        <ChartCard title="30-Day Revenue Forecast" subtitle={forecast?.modelUsed} insight={fInsight} index={3}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={forecast?.forecastData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="ds" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `$${v/1000}k`} tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ stroke: '#334155' }} />
              <Area type="monotone" dataKey="yhat_upper" stroke="none" fill="#3b82f6" fillOpacity={0.1} />
              <Area type="monotone" dataKey="yhat_lower" stroke="none" fill="#0f172a" fillOpacity={1} />
              <Line type="monotone" dataKey="yhat" name="Forecast" stroke="#3b82f6" strokeWidth={2} dot={false} strokeDasharray="5 5" />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
      
    </Layout>
  );
}
