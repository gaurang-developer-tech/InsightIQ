import { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, AlertCircle, CheckCircle2, WifiOff, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { classifyApiError } from '../lib/api';
import AuthHeroPanel from '../components/auth/AuthHeroPanel';
import LoginForm from '../components/auth/LoginForm';
import SignupForm from '../components/auth/SignupForm';
import ForgotPasswordModal from '../components/auth/ForgotPasswordModal';

export default function Login() {
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [serverErr, setServerErr] = useState(null);
  const [done, setDone] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  const wakeTimerRef = useRef(null);
  const { login, register, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  const clearWakeTimer = () => {
    if (wakeTimerRef.current) {
      clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setWakingUp(false);
  };

  useEffect(() => () => clearWakeTimer(), []);

  if (!loading && isAuthenticated && !done) {
    return <Navigate to="/" replace />;
  }

  const startWakeTimer = () => {
    clearWakeTimer();
    wakeTimerRef.current = setTimeout(() => {
      setWakingUp(true);
    }, 3000);
  };

  const handleLoginSubmit = async (email, password) => {
    setServerErr(null);
    setSubmitting(true);
    startWakeTimer();

    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      const classified = classifyApiError(err, 'Invalid email or password.');
      setServerErr({ category: classified.category, message: classified.message });
    } finally {
      clearWakeTimer();
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (formValues) => {
    setServerErr(null);
    setSubmitting(true);
    startWakeTimer();

    try {
      await register(formValues);
      setDone(true);
      setTimeout(() => navigate('/', { replace: true }), 900);
    } catch (err) {
      const classified = classifyApiError(err, 'Registration failed. Please try again.');
      setServerErr({ category: classified.category, message: classified.message });
    } finally {
      clearWakeTimer();
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setServerErr(null);
    setDone(false);
  };

  const ErrIcon =
    serverErr?.category === 'network'
      ? WifiOff
      : serverErr?.category === 'timeout'
        ? Clock
        : AlertCircle;

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      {/* Desktop Left Hero Panel */}
      <AuthHeroPanel />

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 relative overflow-y-auto">
        {/* Ambient background glow */}
        <div
          className="absolute top-[30%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(99,102,241,0.09) 0%, transparent 70%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-[440px] relative z-10"
        >
          {/* Mobile-only Logo (hidden on lg+ desktop where AuthHeroPanel displays it) */}
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-7">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Zap size={18} className="text-white" />
            </div>
            <span className="text-xl font-bold text-slate-50 tracking-tight">
              InsightIQ
            </span>
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h1 className="text-3xl font-bold text-slate-50 tracking-tight mb-1.5">
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h1>
            <p className="text-sm text-slate-400">
              {mode === 'login'
                ? 'Sign in to access your intelligence dashboard.'
                : 'Join thousands of analysts using InsightIQ.'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 mb-6">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'signup', label: 'Sign Up' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === tab.id
                    ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Cold-start slow-wake notice */}
          <AnimatePresence>
            {submitting && wakingUp && (
              <motion.div
                key="wake-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-4 px-3.5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs text-indigo-200 flex items-center gap-2.5"
              >
                <Clock size={14} className="text-indigo-400 shrink-0 animate-pulse" />
                <span>
                  Connecting to server... Free-tier instances can take a few seconds to wake up.
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error / Success banners */}
          <AnimatePresence mode="wait">
            {serverErr && (
              <motion.div
                key="server-err"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-4 px-3.5 py-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs sm:text-sm text-rose-300 flex items-start gap-2.5"
              >
                <ErrIcon size={16} className="shrink-0 mt-0.5 text-rose-400" />
                <span>{serverErr.message}</span>
              </motion.div>
            )}
            {done && (
              <motion.div
                key="signup-ok"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 px-3.5 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-sm text-emerald-300 flex items-center gap-2.5"
              >
                <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
                <span>Account created! Redirecting...</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Auth Forms */}
          <AnimatePresence mode="wait">
            {mode === 'login' ? (
              <LoginForm
                emailValue={loginEmail}
                onEmailChange={setLoginEmail}
                onSubmit={handleLoginSubmit}
                onDemoLogin={handleLoginSubmit}
                onForgotPassword={() => setForgotOpen(true)}
                submitting={submitting}
                wakingUp={wakingUp}
              />
            ) : (
              <SignupForm
                onSubmit={handleSignupSubmit}
                submitting={submitting}
                wakingUp={wakingUp}
              />
            )}
          </AnimatePresence>

          {/* Bottom switch link */}
          <p className="text-center mt-6 text-sm text-slate-400">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
            >
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </motion.div>
      </div>

      <ForgotPasswordModal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={loginEmail}
        onUseDemoCredentials={(demoEmail, demoPassword) => {
          setLoginEmail(demoEmail);
          handleLoginSubmit(demoEmail, demoPassword);
        }}
      />
    </div>
  );
}
