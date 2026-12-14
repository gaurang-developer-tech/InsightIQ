import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { HelpCircle, TrendingDown, PackageMinus, Map, BadgeDollarSign, ShieldAlert, Users, PackageOpen, Globe, TrendingUp, Search, ArrowRight } from 'lucide-react';
import Layout from '../components/layout/Layout';
import { useFilters } from '../contexts/FilterContext';
import toast from 'react-hot-toast';

const QUESTIONS = [
  {
    category: 'Profitability & Margins',
    icon: TrendingDown,
    color: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'hover:border-rose-500/50',
    questions: [
      { text: 'Why is profit decreasing this month?', link: '/sales?focus=profit_drop' },
      { text: 'Are discounts hurting our overall profitability?', link: '/scenario?focus=discounts' },
      { text: 'Which product categories are becoming risky?', link: '/products?focus=margins' }
    ]
  },
  {
    category: 'Customer Behavior',
    icon: Users,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'hover:border-blue-500/50',
    questions: [
      { text: 'Which customers generate the most profit?', link: '/customers?focus=top_tier' },
      { text: 'Which customers might stop purchasing soon?', link: '/customers?focus=churn_risk' },
      { text: 'What are our most valuable customer segments?', link: '/customers?focus=segments' }
    ]
  },
  {
    category: 'Product & Inventory',
    icon: PackageOpen,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'hover:border-emerald-500/50',
    questions: [
      { text: 'Which products should be discontinued?', link: '/products?focus=bottom_tier' },
      { text: 'Where should inventory be increased?', link: '/regional?focus=stockouts' },
      { text: 'Which products deserve more marketing?', link: '/products?focus=high_growth' }
    ]
  },
  {
    category: 'Regional Expansion',
    icon: Globe,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'hover:border-purple-500/50',
    questions: [
      { text: 'Which regions deserve more investment?', link: '/regional?focus=expansion' },
      { text: 'Why are sales declining in the West?', link: '/regional?focus=west_decline' },
      { text: 'How do our international markets compare?', link: '/regional?focus=international' }
    ]
  }
];

export default function QuestionsHub() {
  const navigate = useNavigate();
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;
  const [searchQuery, setSearchQuery] = useState('');

  const handleQuestionClick = (text) => {
    if (!datasetId) {
      toast.error('Please select a dataset first to answer this question.');
      return;
    }
    navigate('/ask', { state: { initialQuery: text } });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (!datasetId) {
      toast.error('Please select a dataset first to ask AI.');
      return;
    }
    navigate('/ask', { state: { initialQuery: searchQuery } });
  };

  return (
    <Layout title="Business Intelligence Hub" subtitle="What business question can we answer today?">
      <div className="max-w-6xl mx-auto py-8">
        
        <div className="text-center mb-16">
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center justify-center p-4 bg-blue-500/10 rounded-full mb-6 text-blue-400">
            <HelpCircle size={48} />
          </motion.div>
          <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="text-4xl font-bold text-white mb-4 tracking-tight">
            Ask a better question. Make a better decision.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="text-lg text-slate-400 max-w-2xl mx-auto mb-10">
            Type a plain-English question about your data, or select a critical business question below. InsightIQ will automatically execute the necessary SQL and generate actionable recommendations.
          </motion.p>
          
          <motion.form 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.3 }}
            onSubmit={handleSearchSubmit}
            className="max-w-2xl mx-auto relative group"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-2xl blur opacity-25 group-hover:opacity-40 transition-opacity"></div>
            <div className="relative flex items-center bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl focus-within:border-blue-500 transition-colors">
              <Search className="text-slate-400 ml-4 shrink-0" size={24} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Which region had the highest profit margin last quarter?"
                className="w-full bg-transparent border-none text-white px-4 py-5 focus:outline-none placeholder:text-slate-500 text-lg"
              />
              <button 
                type="submit"
                disabled={!searchQuery.trim()}
                className="mr-3 p-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-xl transition-colors shrink-0"
              >
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {QUESTIONS.map((cat, idx) => (
            <motion.div 
              key={cat.category}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * idx }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className={`p-3 rounded-xl ${cat.bg} ${cat.color}`}>
                  <cat.icon size={24} />
                </div>
                <h2 className="text-xl font-semibold text-white">{cat.category}</h2>
              </div>
              
              <div className="space-y-3">
                {cat.questions.map((q, qIdx) => (
                  <button
                    key={qIdx}
                    onClick={() => handleQuestionClick(q.text)}
                    className={`w-full text-left p-4 rounded-xl bg-slate-800/50 border border-transparent transition-all group flex items-center justify-between ${cat.border}`}
                  >
                    <span className="text-slate-300 group-hover:text-white font-medium transition-colors">{q.text}</span>
                    <span className={`opacity-0 group-hover:opacity-100 transition-opacity ${cat.color}`}>→</span>
                  </button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </Layout>
  );
}
