import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { Send, Bot, User, Sparkles, Loader2, Database, Table as TableIcon, BarChart as BarChartIcon, LineChart as LineChartIcon, PieChart as PieChartIcon } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import api from '../lib/api';

const COLORS = ['#3b82f6', '#14b8a6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];

export default function AskAI() {
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: "Hello! I'm InsightIQ's AI analyst. Ask me anything about your dataset in plain English, and I'll generate the SQL, analyze the results, and build a chart for you."
    }
  ]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const executeQuery = async (textToSearch) => {
    if (!textToSearch.trim() || !datasetId) return;

    const userMessage = { role: 'user', text: textToSearch };
    setMessages((prev) => [...prev, userMessage]);
    setQuery('');
    setLoading(true);

    try {
      const res = await api.post('/api/v1/analytics/ask', {
        datasetId,
        question: userMessage.text
      });
      
      const { data, explanation, chartType, query: sqlQuery } = res.data.data;
      
      setMessages((prev) => [...prev, {
        role: 'ai',
        text: explanation,
        data,
        chartType,
        sqlQuery
      }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        role: 'ai',
        text: err.response?.data?.message || err.message || "I'm sorry, I couldn't process that request.",
        error: true
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeQuery(query);
  };

  const initialRun = useRef(false);

  useEffect(() => {
    if (location.state?.initialQuery && datasetId && !initialRun.current) {
      initialRun.current = true;
      executeQuery(location.state.initialQuery);
      // Clear state so it doesn't re-trigger on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state?.initialQuery, datasetId]);

  const renderChart = (data, type) => {
    if (!data || data.length === 0) return null;
    
    // Auto-detect keys for visualization
    const keys = Object.keys(data[0]);
    const nameKey = keys.find(k => typeof data[0][k] === 'string' && k !== 'date' && k !== 'ds') || keys[0];
    const valueKey = keys.find(k => typeof data[0][k] === 'number') || keys[1];

    if (!valueKey) {
      type = 'table'; // Fallback if no numeric value
    }

    if (type === 'bar') {
      return (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey={nameKey} tick={{ fill: '#64748b', fontSize: 12 }} />
            <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
            <Tooltip cursor={{ fill: '#1e293b' }} />
            <Bar dataKey={valueKey} fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (type === 'pie') {
      return (
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Tooltip />
            <Pie data={data} dataKey={valueKey} nameKey={nameKey} cx="50%" cy="50%" innerRadius={60} outerRadius={100} fill="#82ca9d">
              {data.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (type === 'line') {
      return (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey={nameKey} tick={{ fill: '#64748b', fontSize: 12 }} />
            <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
            <Tooltip cursor={{ stroke: '#334155' }} />
            <Line type="monotone" dataKey={valueKey} stroke="#10b981" strokeWidth={3} dot={true} />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    // Default to Table
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="text-xs text-slate-500 uppercase bg-slate-800/50">
            <tr>
              {keys.map(k => <th key={k} className="px-4 py-3">{k}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-b border-slate-800 last:border-0 hover:bg-slate-800/30">
                {keys.map(k => (
                  <td key={k} className="px-4 py-3 text-xs">{
                    typeof row[k] === 'number' ? row[k].toLocaleString(undefined, {maximumFractionDigits:2}) : String(row[k])
                  }</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <Layout title="Ask AI" subtitle="Natural language queries translated to SQL">
      <div className="max-w-4xl mx-auto h-[calc(100vh-140px)] flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
        
        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'ai' && (
                <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0">
                  <Sparkles size={16} className="text-blue-400" />
                </div>
              )}
              
              <div className={`flex flex-col gap-2 max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-blue-600 text-white rounded-tr-sm' 
                    : msg.error
                      ? 'bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-tl-sm'
                      : 'bg-slate-800 border border-slate-700 text-slate-300 rounded-tl-sm'
                }`}>
                  {msg.text}
                </div>
                
                {msg.sqlQuery && (
                  <div className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto text-[11px] font-mono text-slate-400">
                    {msg.sqlQuery}
                  </div>
                )}
                
                {msg.data && msg.data.length > 0 && (
                  <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 mt-2">
                    {renderChart(msg.data, msg.chartType)}
                  </div>
                )}
              </div>
              
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
                  <User size={16} className="text-slate-400" />
                </div>
              )}
            </motion.div>
          ))}
          {loading && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0">
                <Loader2 size={16} className="text-blue-400 animate-spin" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-slate-800 border border-slate-700 rounded-tl-sm flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" />
                  <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        {/* Input Area */}
        <div className="p-4 bg-slate-800/50 border-t border-slate-800">
          {!datasetId && (
            <div className="mb-3 px-3 py-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-lg flex items-center gap-2">
              <Database size={14} /> Please select a dataset from the top bar before asking questions.
            </div>
          )}
          <form onSubmit={handleSubmit} className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Show me top 5 products by revenue..."
              disabled={!datasetId || loading}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-4 pr-12 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!datasetId || !query.trim() || loading}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
        
      </div>
    </Layout>
  );
}
