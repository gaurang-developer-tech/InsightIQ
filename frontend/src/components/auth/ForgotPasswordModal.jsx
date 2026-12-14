import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, KeyRound, Lock, Loader2, AlertCircle, CheckCircle2, Info, Copy } from 'lucide-react';
import api, { classifyApiError } from '../../lib/api';
import { AuthField, PasswordField, validateEmail } from './AuthField';
import { DEMO_CREDENTIALS } from './LoginForm';

export default function ForgotPasswordModal({ isOpen, onClose, initialEmail = '', onUseDemoCredentials }) {
  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'done'
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail(initialEmail || '');
      setStep('request');
      setToken('');
      setNewPassword('');
      setConfirmPassword('');
      setDevToken('');
      setError(null);
      setInfoMsg(null);
      setCopied(false);
    }
  }, [isOpen, initialEmail]);

  if (!isOpen) return null;

  const isDemoAccount = email.trim().toLowerCase() === DEMO_CREDENTIALS.email;

  const handleRequestToken = async (e) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    if (isDemoAccount) {
      setError(
        `Password resets are disabled for the shared demo account. Sign in with ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}.`
      );
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMsg(null);

    try {
      const { data } = await api.post('/api/v1/auth/forgot-password', {
        email: email.trim().toLowerCase(),
      });
      const returnedToken = data?.data?.resetToken || '';
      setDevToken(returnedToken);
      if (returnedToken) {
        setToken(returnedToken);
      }
      setInfoMsg(data?.message || 'If your email is registered, a reset token has been generated.');
      setStep('reset');
    } catch (err) {
      setError(classifyApiError(err, 'Unable to start password reset.').message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('Please enter your password reset token.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post('/api/v1/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      setStep('done');
    } catch (err) {
      setError(classifyApiError(err, 'Failed to reset password.').message);
    } finally {
      setLoading(false);
    }
  };

  const copyDevToken = async () => {
    if (!devToken) return;
    try {
      await navigator.clipboard.writeText(devToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          className="relative z-10 w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-100">Reset Password</h2>
              <p className="text-xs text-slate-400">
                {step === 'request' && 'Enter your account email to generate a reset token.'}
                {step === 'reset' && 'Paste your reset token and choose a new password.'}
                {step === 'done' && 'Your password has been updated.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-4">
            {/* Shared Demo Account Notice */}
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs text-indigo-200 flex items-start gap-2.5">
              <Info size={15} className="text-indigo-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>
                  Password resets are disabled on the shared demo account. Demo login:
                </p>
                <p className="font-mono text-[11px] text-indigo-100">
                  {DEMO_CREDENTIALS.email} / {DEMO_CREDENTIALS.password}
                </p>
                {onUseDemoCredentials && (
                  <button
                    type="button"
                    onClick={() => {
                      onUseDemoCredentials(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
                      onClose();
                    }}
                    className="text-cyan-300 hover:text-cyan-200 font-semibold underline"
                  >
                    Sign in with Demo Account instead
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {infoMsg && step === 'reset' && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 space-y-2">
                <p>{infoMsg}</p>
                {devToken && (
                  <div className="flex items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5">
                    <span className="font-mono text-[11px] text-slate-300 truncate">
                      {devToken}
                    </span>
                    <button
                      type="button"
                      onClick={copyDevToken}
                      className="text-indigo-400 hover:text-indigo-300 shrink-0 flex items-center gap-1 text-[11px] font-medium"
                    >
                      <Copy size={12} />
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === 'request' && (
              <form onSubmit={handleRequestToken} className="space-y-4">
                <AuthField
                  label="Account Email"
                  icon={Mail}
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('reset')}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    Already have a token?
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {loading && <Loader2 size={14} className="animate-spin" />}
                    <span>Generate Reset Token</span>
                  </button>
                </div>
              </form>
            )}

            {step === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <AuthField
                  label="Reset Token"
                  icon={KeyRound}
                  type="text"
                  placeholder="Paste reset token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
                <PasswordField
                  label="New Password"
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <PasswordField
                  label="Confirm Password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('request');
                      setError(null);
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {loading ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                    <span>Update Password</span>
                  </button>
                </div>
              </form>
            )}

            {step === 'done' && (
              <div className="space-y-4 text-center py-2">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle2 size={24} />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-100">Password Updated</p>
                  <p className="text-xs text-slate-400">
                    You can now sign in with your new password.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
