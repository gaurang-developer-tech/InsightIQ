import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Building2, Briefcase, ArrowRight, Loader2 } from 'lucide-react';
import { AuthField, PasswordField, validateEmail } from './AuthField';

export default function SignupForm({ onSubmit, submitting, wakingUp }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [company, setCompany] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [touched, setTouched] = useState({});

  const errors = {
    fullName: fullName.trim().length >= 2 ? null : 'Full name must be at least 2 characters',
    email: validateEmail(email),
    password: password.length >= 6 ? null : 'Password must be at least 6 characters',
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched({ fullName: true, email: true, password: true });
    if (errors.fullName || errors.email || errors.password) return;
    onSubmit({ fullName, email, password, company, jobRole });
  };

  return (
    <motion.form
      key="signup-form"
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.18 }}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-3.5"
    >
      <AuthField
        label="Full Name"
        icon={User}
        type="text"
        placeholder="Jane Doe"
        autoComplete="name"
        value={fullName}
        error={errors.fullName}
        touched={touched.fullName}
        onChange={(e) => setFullName(e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
      />

      <AuthField
        label="Email Address"
        icon={Mail}
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        value={email}
        error={errors.email}
        touched={touched.email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
      />

      <PasswordField
        label="Password"
        placeholder="At least 6 characters"
        autoComplete="new-password"
        value={password}
        error={errors.password}
        touched={touched.password}
        onChange={(e) => setPassword(e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
      />

      {/* Business info divider */}
      <div className="flex items-center gap-2.5 my-0.5">
        <div className="flex-1 h-px bg-slate-800" />
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Business Info
        </span>
        <div className="flex-1 h-px bg-slate-800" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AuthField
          label="Company"
          icon={Building2}
          type="text"
          placeholder="Acme Corp"
          optional
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <AuthField
          label="Job Role"
          icon={Briefcase}
          type="text"
          placeholder="Data Analyst"
          optional
          value={jobRole}
          onChange={(e) => setJobRole(e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-1 w-full bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-500 hover:to-indigo-500 text-white font-semibold py-3 px-5 rounded-xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {submitting ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>{wakingUp ? 'Connecting to server...' : 'Creating account...'}</span>
          </>
        ) : (
          <>
            <span>Create Account</span>
            <ArrowRight size={15} />
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-slate-500 mt-0.5">
        By signing up you agree to our Terms of Service and Privacy Policy.
      </p>
    </motion.form>
  );
}
