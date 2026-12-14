import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { AuthField, PasswordField, validateEmail } from './AuthField';

export const DEMO_CREDENTIALS = {
  email: 'demo@insightiq.ai',
  password: 'Demo@1234',
};

export default function LoginForm({
  onSubmit,
  onDemoLogin,
  onForgotPassword,
  submitting,
  wakingUp,
  emailValue,
  onEmailChange,
}) {
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});

  const errors = {
    email: validateEmail(emailValue),
    password: password ? null : 'Password is required',
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (errors.email || errors.password) return;
    onSubmit(emailValue, password);
  };

  const handleDemoClick = () => {
    onEmailChange(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setTouched({ email: true, password: true });
    onDemoLogin(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
  };

  return (
    <motion.form
      key="login-form"
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 12 }}
      transition={{ duration: 0.18 }}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4"
    >
      <AuthField
        label="Email Address"
        icon={Mail}
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        value={emailValue}
        error={errors.email}
        touched={touched.email}
        onChange={(e) => onEmailChange(e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
      />

      <PasswordField
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        value={password}
        error={errors.password}
        touched={touched.password}
        onChange={(e) => setPassword(e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        labelRight={
          <button
            type="button"
            onClick={onForgotPassword}
            className="text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Forgot password?
          </button>
        }
      />

      <button
        type="submit"
        disabled={submitting}
        className="mt-1 w-full bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-500 hover:to-indigo-500 text-white font-semibold py-3 px-5 rounded-xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {submitting ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>{wakingUp ? 'Connecting to server...' : 'Signing in...'}</span>
          </>
        ) : (
          <>
            <span>Sign In</span>
            <ArrowRight size={15} />
          </>
        )}
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3 my-1">
        <div className="flex-1 h-px bg-slate-800" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Or explore instantly
        </span>
        <div className="flex-1 h-px bg-slate-800" />
      </div>

      {/* One-Click Demo Account */}
      <button
        type="button"
        disabled={submitting}
        onClick={handleDemoClick}
        className="w-full bg-slate-900 hover:bg-slate-800/90 border border-slate-700/80 hover:border-indigo-500/50 text-slate-200 font-medium py-2.5 px-4 rounded-xl flex items-center justify-between gap-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed group"
      >
        <span className="flex items-center gap-2 text-sm">
          <Sparkles size={15} className="text-cyan-400 group-hover:scale-110 transition-transform" />
          <span>Try Demo Account</span>
        </span>
        <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md">
          {DEMO_CREDENTIALS.email}
        </span>
      </button>
    </motion.form>
  );
}
