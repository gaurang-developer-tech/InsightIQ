import { motion } from 'framer-motion';
import { Briefcase, Code, Database, LayoutDashboard, Sparkles, BrainCircuit } from 'lucide-react';

export default function PortfolioMode() {
  return (
    <div className="min-h-screen bg-[#020817] text-slate-300">
      <div className="max-w-5xl mx-auto space-y-12 py-16 px-6">
        
        {/* Header Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />
          <h1 className="text-4xl font-extrabold text-white mb-4 tracking-tight">InsightIQ: Enterprise Decision Intelligence Platform</h1>
          <p className="text-xl text-blue-300 max-w-3xl leading-relaxed">
            A full-stack, AI-driven analytics engine designed to transform raw transaction data into automated executive narratives, predictive models, and actionable business strategies.
          </p>
          
          <div className="mt-8 flex gap-4">
             <div className="bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
               <Database className="text-blue-400" size={18} />
               <span className="text-sm font-semibold text-slate-300">PostgreSQL + Prisma</span>
             </div>
             <div className="bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
               <Code className="text-emerald-400" size={18} />
               <span className="text-sm font-semibold text-slate-300">Node.js + Express</span>
             </div>
             <div className="bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
               <BrainCircuit className="text-rose-400" size={18} />
               <span className="text-sm font-semibold text-slate-300">Python + FastAPI + Scikit-Learn</span>
             </div>
             <div className="bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
               <LayoutDashboard className="text-amber-400" size={18} />
               <span className="text-sm font-semibold text-slate-300">React + Tailwind + Vite</span>
             </div>
          </div>
        </div>

        {/* STAR Answers */}
        <div>
          <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
            <Briefcase className="text-blue-500" /> Interview STAR Answers
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div initial={{opacity: 0, y: 10}} whileInView={{opacity: 1, y: 0}} viewport={{once:true}} className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-blue-300 mb-4">Handling Heavy ML Pipelines in Node.js</h3>
              <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
                <p><span className="font-bold text-white">Situation:</span> Processing 50k+ row datasets while running Scikit-Learn models was blocking the Node.js event loop, causing API timeouts.</p>
                <p><span className="font-bold text-white">Task:</span> Architect a non-blocking ETL pipeline that can scale for heavy data workloads.</p>
                <p><span className="font-bold text-white">Action:</span> I decoupled the monolithic backend into two microservices. Node.js acts as an async API Gateway, proxying streams to a stateless Python FastAPI service. Python leverages Pandas' vectorized operations for cleaning/profiling/ML, and returns a JSON payload back to Node.js for Prisma batch inserts.</p>
                <p><span className="font-bold text-white text-emerald-400">Result:</span> Eliminated event loop blocking, reduced processing latency by 60%, and established a scalable, independently deployable ML intelligence layer.</p>
              </div>
            </motion.div>

            <motion.div initial={{opacity: 0, y: 10}} whileInView={{opacity: 1, y: 0}} viewport={{once:true}} transition={{delay: 0.1}} className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-rose-300 mb-4">Automating Predictive Model Selection</h3>
              <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
                <p><span className="font-bold text-white">Situation:</span> Standard BI tools use generic linear trendlines for forecasting, which perform terribly on highly seasonal or volatile retail datasets.</p>
                <p><span className="font-bold text-white">Task:</span> Build a forecasting engine that dynamically adapts to the specific shape of any uploaded dataset.</p>
                <p><span className="font-bold text-white">Action:</span> I engineered a "Model Tournament" system. Upon upload, the backend splits data into 80/20 train/test. It concurrently trains Prophet, Random Forest, and Linear Regression models. It computes RMSE, MAE, and MAPE on the holdout set.</p>
                <p><span className="font-bold text-white text-emerald-400">Result:</span> The system automatically selects the model with the lowest MAPE, ensuring maximum projection accuracy while providing an explainable output for executives.</p>
              </div>
            </motion.div>
          </div>
        </div>
        
        {/* Architecture Highlights */}
        <div>
          <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
            <Sparkles className="text-emerald-500" /> Architectural Differentiators
          </h2>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 prose prose-invert max-w-none">
            <ul>
              <li><strong>Stateless Intelligence Layer:</strong> The Python service does not connect to the database. It is entirely stateless, making it extremely easy to scale horizontally via Kubernetes.</li>
              <li><strong>Natural Language Text-to-SQL:</strong> Integrated Google Gemini using strict prompt engineering. By injecting the exact Prisma schema and statistical bounds into the context window, it prevents SQL hallucinations and strictly enforces read-only operations.</li>
              <li><strong>Evidence-Based Decisioning:</strong> Recommendations are not hardcoded. They are dynamically generated through variance analysis (identifying exactly which region/category caused a revenue drop) and saved in PostgreSQL as actionable timeline events.</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
}
