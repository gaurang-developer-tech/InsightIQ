import { Zap, CheckCircle2 } from 'lucide-react';

const FEATURES = [
  'AI-powered decision intelligence',
  'Real-time scenario simulations',
  'Natural language data queries',
  'Executive reporting & storytelling',
];

export default function AuthHeroPanel() {
  return (
    <aside
      className="hidden lg:flex lg:w-[45%] flex-col justify-between p-12 relative overflow-hidden shrink-0 border-r border-slate-800/60"
      style={{
        background:
          'linear-gradient(135deg, #0c0a26 0%, #15104f 40%, #0d1b4b 70%, #082038 100%)',
      }}
    >
      {/* Ambient glow blobs */}
      <div
        className="absolute -top-24 -right-20 w-96 h-96 rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.28) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute -bottom-20 -left-16 w-72 h-72 rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(139,92,246,0.22) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute top-[45%] left-[35%] w-56 h-56 rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(6,182,212,0.14) 0%, transparent 70%)',
        }}
      />

      {/* Subtle grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.9) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.9) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Brand */}
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 shrink-0">
            <Zap size={22} className="text-white" />
          </div>
          <span className="text-2xl font-bold text-slate-50 tracking-tight">
            InsightIQ
          </span>
        </div>
        <p className="text-sm text-slate-300/90 leading-relaxed max-w-xs">
          Empowering your enterprise with{' '}
          <span className="text-indigo-300 font-semibold">AI-driven</span>{' '}
          decision intelligence.
        </p>
      </div>

      {/* Feature highlights */}
      <div className="relative z-10 space-y-3.5 my-8">
        {FEATURES.map((feature) => (
          <div key={feature} className="flex items-center gap-3">
            <div className="w-5 h-5 rounded-full bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center shrink-0">
              <CheckCircle2 size={11} className="text-indigo-300" />
            </div>
            <span className="text-sm text-slate-200">{feature}</span>
          </div>
        ))}
      </div>

      {/* Footer */}
      <p className="relative z-10 text-xs text-slate-400">
        &copy; {new Date().getFullYear()} InsightIQ — Enterprise Analytics Platform
      </p>
    </aside>
  );
}
