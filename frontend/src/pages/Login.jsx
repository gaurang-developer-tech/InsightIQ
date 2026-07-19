import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Mail, Lock, Loader2, User, Briefcase,
  Building2, ArrowRight, CheckCircle2, AlertCircle, Eye, EyeOff
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';

/* ─── Email validator ───────────────────────────────────────── */
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
const validateEmail = (v) => {
  if (!v) return 'Email address is required';
  if (!EMAIL_RE.test(v)) return 'Enter a valid email (e.g. name@company.com)';
  return null;
};

/* ─── Input field ───────────────────────────────────────────── */
function Field({ label, icon: Icon, error, touched, optional, type = 'text', rightSlot, ...rest }) {
  const hasError = touched && error;
  const isOk     = touched && !error && rest.value;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label style={styles.label}>{label}</label>
        {optional && <span style={styles.optBadge}>Optional</span>}
      </div>

      <div style={{ position: 'relative' }}>
        {/* Left icon */}
        <Icon
          size={15}
          style={{
            position: 'absolute', left: 14, top: '50%',
            transform: 'translateY(-50%)',
            color: hasError ? '#f87171' : isOk ? '#34d399' : '#64748b',
            transition: 'color 0.2s',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        <input
          type={type}
          {...rest}
          style={{
            ...styles.input,
            borderColor: hasError ? 'rgba(248,113,113,0.5)'
              : isOk ? 'rgba(52,211,153,0.4)'
              : 'rgba(51,65,85,0.8)',
            paddingLeft: 42,
            paddingRight: rightSlot ? 44 : 14,
          }}
        />

        {/* Right slot (show/hide password) */}
        {rightSlot && (
          <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)' }}>
            {rightSlot}
          </div>
        )}

        {/* Status dot */}
        {isOk && !rightSlot && (
          <CheckCircle2
            size={14}
            style={{
              position: 'absolute', right: 12, top: '50%',
              transform: 'translateY(-50%)', color: '#34d399',
            }}
          />
        )}
      </div>

      <AnimatePresence>
        {hasError && (
          <motion.p
            key="err"
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            style={styles.errMsg}
          >
            <AlertCircle size={11} style={{ flexShrink: 0 }} /> {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Password field wrapper ───────────────────────────────── */
function PasswordField({ label, error, touched, optional, value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  const EyeIcon = show ? EyeOff : Eye;
  return (
    <Field
      label={label} icon={Lock}
      type={show ? 'text' : 'password'}
      placeholder={placeholder}
      value={value} onChange={onChange}
      error={error} touched={touched}
      optional={optional}
      rightSlot={
        <button type="button" onClick={() => setShow(s => !s)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
          <EyeIcon size={16} style={{ color: '#64748b' }} />
        </button>
      }
    />
  );
}

/* ─── Left brand panel ─────────────────────────────────────── */
const FEATURES = [
  'AI-powered decision intelligence',
  'Real-time scenario simulations',
  'Natural language data queries',
  'Executive reporting & storytelling',
];

function BrandPanel() {
  return (
    <div style={styles.brand}>
      {/* Mesh blobs */}
      <div style={{ ...styles.blob, top: -100, right: -80, width: 380, height: 380, background: 'radial-gradient(circle, rgba(99,102,241,0.25) 0%, transparent 70%)' }} />
      <div style={{ ...styles.blob, bottom: -80, left: -60, width: 300, height: 300, background: 'radial-gradient(circle, rgba(139,92,246,0.20) 0%, transparent 70%)' }} />
      <div style={{ ...styles.blob, top: '45%', left: '35%', width: 220, height: 220, background: 'radial-gradient(circle, rgba(6,182,212,0.12) 0%, transparent 70%)' }} />

      {/* Grid overlay */}
      <div style={styles.grid} />

      {/* Logo */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={styles.logoBox}>
            <Zap size={22} color="#fff" />
          </div>
          <span style={styles.logoText}>InsightIQ</span>
        </div>
        <p style={styles.tagline}>
          Empowering your enterprise with{' '}
          <span style={{ color: '#a5b4fc', fontWeight: 600 }}>AI-driven</span>{' '}
          decision intelligence.
        </p>
      </div>

      {/* Features */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        {FEATURES.map(f => (
          <div key={f} style={styles.featureRow}>
            <div style={styles.featureDot}>
              <CheckCircle2 size={11} color="#a5b4fc" />
            </div>
            <span style={{ fontSize: 14, color: '#cbd5e1' }}>{f}</span>
          </div>
        ))}
      </div>

      {/* Footer */}
      <p style={{ position: 'relative', zIndex: 1, fontSize: 11, color: '#475569' }}>
        &copy; {new Date().getFullYear()} InsightIQ — Enterprise Analytics Platform
      </p>
    </div>
  );
}

/* ─── Main page ────────────────────────────────────────────── */
export default function AuthPage() {
  const [mode, setMode]         = useState('login');
  const [submitting, setSubmit] = useState(false);
  const [serverErr, setServerErr] = useState(null);
  const [done, setDone]         = useState(false);

  /* login state */
  const [lEmail, setLEmail]   = useState('');
  const [lPass,  setLPass]    = useState('');
  const [lTouched, setLTouched] = useState({});

  /* signup state */
  const [sName,  setSName]  = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPass,  setSPass]  = useState('');
  const [sCo,    setSCo]    = useState('');
  const [sRole,  setSRole]  = useState('');
  const [sTouched, setSTouched] = useState({});

  const { login } = useAuth();
  const navigate  = useNavigate();

  /* ── Validators ──────────────────────── */
  const lErrors = {
    email:    validateEmail(lEmail),
    password: lPass ? null : 'Password is required',
  };
  const sErrors = {
    fullName: sName.trim().length >= 2 ? null : 'Full name must be at least 2 characters',
    email:    validateEmail(sEmail),
    password: sPass.length >= 6 ? null : 'Password must be at least 6 characters',
  };

  const touchL = (f) => setLTouched(t => ({ ...t, [f]: true }));
  const touchS = (f) => setSTouched(t => ({ ...t, [f]: true }));
  const touchAllL = () => setLTouched({ email: true, password: true });
  const touchAllS = () => setSTouched({ fullName: true, email: true, password: true });

  const hasLErr = Object.values(lErrors).some(Boolean);
  const hasSErr = Object.values(sErrors).some(Boolean);

  /* ── Submit login ───────────────────── */
  const handleLogin = async (e) => {
    e.preventDefault();
    touchAllL();
    if (hasLErr) return;
    setServerErr(null);
    setSubmit(true);
    try {
      await login(lEmail, lPass);
      navigate('/');
    } catch (err) {
      setServerErr(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setSubmit(false);
    }
  };

  /* ── Submit signup ──────────────────── */
  const handleSignup = async (e) => {
    e.preventDefault();
    touchAllS();
    if (hasSErr) return;
    setServerErr(null);
    setSubmit(true);
    try {
      await api.post('/api/v1/auth/register', {
        fullName: sName.trim(),
        email: sEmail.trim().toLowerCase(),
        password: sPass,
        company: sCo || undefined,
        jobRole: sRole || undefined,
      });
      setDone(true);
      await login(sEmail.trim().toLowerCase(), sPass);
      setTimeout(() => navigate('/'), 900);
    } catch (err) {
      setServerErr(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setSubmit(false);
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setServerErr(null);
    setDone(false);
  };

  return (
    <div style={styles.page}>
      {/* ── LEFT ── */}
      <div style={{ display: 'none', ...styles.leftCol }}>
        <BrandPanel />
      </div>
      {/* CSS media query approach: show left only on large screens */}
      <style>{`
        @media (min-width: 1024px) {
          .auth-left { display: flex !important; width: 45%; }
          .auth-right { flex: 1; }
        }
        .auth-left { display: none; flex-direction: column; background: linear-gradient(135deg,#0c0a26 0%,#15104f 40%,#0d1b4b 70%,#082038 100%); overflow: hidden; position: relative; }
        .auth-input:focus { outline: none; border-color: rgba(99,102,241,0.7) !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .auth-input::placeholder { color: #334155; }
        .auth-input { transition: border-color 0.2s, box-shadow 0.2s; }
        .auth-tab { transition: background 0.2s, color 0.2s, box-shadow 0.2s; }
        .auth-btn { transition: background 0.18s, transform 0.1s, box-shadow 0.18s; }
        .auth-btn:hover:not(:disabled) { background: #4f46e5 !important; }
        .auth-btn:active:not(:disabled) { transform: scale(0.98); }
        .auth-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .switch-link { background: none; border: none; cursor: pointer; color: #818cf8; font-weight: 600; padding: 0; font-size: 14px; transition: color 0.15s; }
        .switch-link:hover { color: #a5b4fc; }
      `}</style>

      <div className="auth-left">
        <BrandPanel />
      </div>

      {/* ── RIGHT ── */}
      <div className="auth-right" style={styles.right}>
        {/* Glow */}
        <div style={styles.glow} />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          style={styles.formCard}
        >
          {/* Mobile logo */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 28 }} className="lg:hidden">
            <div style={styles.logoBox}><Zap size={18} color="#fff" /></div>
            <span style={{ ...styles.logoText, fontSize: 20 }}>InsightIQ</span>
          </div>

          {/* Heading */}
          <div style={{ marginBottom: 28 }}>
            <h1 style={styles.heading}>
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h1>
            <p style={styles.subheading}>
              {mode === 'login'
                ? 'Sign in to access your intelligence dashboard.'
                : 'Join thousands of analysts using InsightIQ.'}
            </p>
          </div>

          {/* Tab toggle */}
          <div style={styles.tabBar}>
            {['login', 'signup'].map(m => (
              <button
                key={m}
                className="auth-tab"
                onClick={() => switchMode(m)}
                style={{
                  ...styles.tab,
                  ...(mode === m ? styles.tabActive : styles.tabInactive),
                }}
              >
                {m === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>

          {/* Server error / success */}
          <AnimatePresence mode="wait">
            {serverErr && (
              <motion.div key="serr"
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                style={styles.alertErr}>
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
                {serverErr}
              </motion.div>
            )}
            {done && (
              <motion.div key="ok"
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
                style={styles.alertOk}>
                <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                Account created! Redirecting…
              </motion.div>
            )}
          </AnimatePresence>

          {/* Forms */}
          <AnimatePresence mode="wait">
            {mode === 'login' ? (
              <motion.form key="lf"
                initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 14 }}
                transition={{ duration: 0.18 }}
                onSubmit={handleLogin} noValidate
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
              >
                <Field
                  label="Email Address" icon={Mail}
                  type="email" placeholder="you@company.com"
                  value={lEmail}
                  error={lErrors.email}
                  touched={lTouched.email}
                  onChange={e => setLEmail(e.target.value)}
                  onBlur={() => touchL('email')}
                  className="auth-input"
                />
                <PasswordField
                  label="Password"
                  placeholder="Enter your password"
                  value={lPass}
                  error={lErrors.password}
                  touched={lTouched.password}
                  onChange={e => setLPass(e.target.value)}
                  onBlur={() => touchL('password')}
                />

                <button type="submit" disabled={submitting} className="auth-btn"
                  style={{ ...styles.submitBtn, marginTop: 4 }}>
                  {submitting
                    ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Signing in…</>
                    : <><span>Sign In</span><ArrowRight size={15} /></>
                  }
                </button>
              </motion.form>
            ) : (
              <motion.form key="sf"
                initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.18 }}
                onSubmit={handleSignup} noValidate
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <Field
                  label="Full Name" icon={User}
                  type="text" placeholder="Jane Doe"
                  value={sName} error={sErrors.fullName} touched={sTouched.fullName}
                  onChange={e => setSName(e.target.value)}
                  onBlur={() => touchS('fullName')}
                  className="auth-input"
                />
                <Field
                  label="Email Address" icon={Mail}
                  type="email" placeholder="you@company.com"
                  value={sEmail} error={sErrors.email} touched={sTouched.email}
                  onChange={e => setSEmail(e.target.value)}
                  onBlur={() => touchS('email')}
                  className="auth-input"
                />
                <PasswordField
                  label="Password"
                  placeholder="At least 6 characters"
                  value={sPass}
                  error={sErrors.password}
                  touched={sTouched.password}
                  onChange={e => setSPass(e.target.value)}
                  onBlur={() => touchS('password')}
                />

                {/* Business info divider */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '2px 0' }}>
                  <div style={{ flex: 1, height: 1, background: '#1e293b' }} />
                  <span style={{ fontSize: 10, color: '#475569', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Business Info
                  </span>
                  <div style={{ flex: 1, height: 1, background: '#1e293b' }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <Field
                    label="Company" icon={Building2}
                    type="text" placeholder="Acme Corp"
                    optional value={sCo}
                    onChange={e => setSCo(e.target.value)}
                    className="auth-input"
                  />
                  <Field
                    label="Job Role" icon={Briefcase}
                    type="text" placeholder="Data Analyst"
                    optional value={sRole}
                    onChange={e => setSRole(e.target.value)}
                    className="auth-input"
                  />
                </div>

                <button type="submit" disabled={submitting} className="auth-btn"
                  style={{ ...styles.submitBtn, marginTop: 4 }}>
                  {submitting
                    ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Creating account…</>
                    : <><span>Create Account</span><ArrowRight size={15} /></>
                  }
                </button>

                <p style={{ textAlign: 'center', fontSize: 11, color: '#475569', marginTop: 2 }}>
                  By signing up you agree to our Terms of Service and Privacy Policy.
                </p>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Bottom switch link */}
          <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: '#64748b' }}>
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button className="switch-link" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}>
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </motion.div>
      </div>

      {/* Spin keyframes */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/* ─── Style constants ──────────────────────────────────────── */
const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    background: '#020617',
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  leftCol: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '48px 44px',
  },
  brand: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    height: '100%',
    padding: '48px 44px',
  },
  blob: {
    position: 'absolute',
    borderRadius: '50%',
    filter: 'blur(70px)',
    pointerEvents: 'none',
  },
  grid: {
    position: 'absolute',
    inset: 0,
    opacity: 0.04,
    backgroundImage: `linear-gradient(rgba(255,255,255,0.9) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.9) 1px, transparent 1px)`,
    backgroundSize: '40px 40px',
    pointerEvents: 'none',
  },
  logoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 24px rgba(99,102,241,0.4)',
    flexShrink: 0,
  },
  logoText: {
    fontSize: 24,
    fontWeight: 700,
    color: '#f8fafc',
    letterSpacing: '-0.02em',
  },
  tagline: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 1.6,
    maxWidth: 260,
  },
  featureRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  featureDot: {
    width: 22,
    height: 22,
    borderRadius: '50%',
    background: 'rgba(99,102,241,0.15)',
    border: '1px solid rgba(99,102,241,0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 24px',
    position: 'relative',
    background: '#020617',
  },
  glow: {
    position: 'absolute',
    top: '30%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 500,
    height: 500,
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(99,102,241,0.09) 0%, transparent 70%)',
    pointerEvents: 'none',
  },
  formCard: {
    width: '100%',
    maxWidth: 440,
    position: 'relative',
    zIndex: 1,
  },
  heading: {
    fontSize: 30,
    fontWeight: 700,
    color: '#f8fafc',
    letterSpacing: '-0.03em',
    marginBottom: 6,
    lineHeight: 1.2,
  },
  subheading: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 1.5,
  },
  tabBar: {
    display: 'flex',
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  tab: {
    flex: 1,
    padding: '9px 0',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    borderRadius: 9,
    cursor: 'pointer',
  },
  tabActive: {
    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
    color: '#fff',
    boxShadow: '0 2px 12px rgba(99,102,241,0.35)',
  },
  tabInactive: {
    background: 'transparent',
    color: '#64748b',
  },
  input: {
    width: '100%',
    background: 'rgba(15,23,42,0.7)',
    border: '1px solid rgba(51,65,85,0.8)',
    borderRadius: 10,
    padding: '11px 14px',
    fontSize: 14,
    color: '#f1f5f9',
    boxSizing: 'border-box',
  },
  label: {
    fontSize: 11,
    fontWeight: 700,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
  },
  optBadge: {
    fontSize: 10,
    color: '#475569',
    fontWeight: 500,
    background: '#1e293b',
    padding: '1px 6px',
    borderRadius: 4,
  },
  errMsg: {
    fontSize: 11,
    color: '#f87171',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  submitBtn: {
    width: '100%',
    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
    color: '#fff',
    border: 'none',
    borderRadius: 11,
    padding: '13px 20px',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 20px rgba(99,102,241,0.35)',
    letterSpacing: '-0.01em',
  },
  alertErr: {
    marginBottom: 16,
    padding: '12px 14px',
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.2)',
    borderRadius: 10,
    fontSize: 13,
    color: '#f87171',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  alertOk: {
    marginBottom: 16,
    padding: '12px 14px',
    background: 'rgba(52,211,153,0.08)',
    border: '1px solid rgba(52,211,153,0.2)',
    borderRadius: 10,
    fontSize: 13,
    color: '#34d399',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
};
