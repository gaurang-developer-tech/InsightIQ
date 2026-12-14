import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';

const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

export const validateEmail = (value) => {
  if (!value) return 'Email address is required';
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email (e.g. name@company.com)';
  return null;
};

export function AuthField({
  label,
  icon: Icon,
  error,
  touched,
  optional,
  type = 'text',
  rightSlot,
  labelRight,
  className = '',
  ...rest
}) {
  const hasError = Boolean(touched && error);
  const isOk = Boolean(touched && !error && rest.value);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </label>
        {optional && (
          <span className="text-[10px] font-medium text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
            Optional
          </span>
        )}
        {labelRight}
      </div>

      <div className="relative">
        <Icon
          size={15}
          className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10 transition-colors ${
            hasError ? 'text-rose-400' : isOk ? 'text-emerald-400' : 'text-slate-500'
          }`}
        />

        <input
          type={type}
          {...rest}
          className={`w-full bg-slate-900/75 border rounded-xl py-2.5 pl-10 ${
            rightSlot ? 'pr-11' : 'pr-9'
          } text-sm text-slate-100 placeholder-slate-600 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
            hasError
              ? 'border-rose-400/60'
              : isOk
                ? 'border-emerald-400/50'
                : 'border-slate-700/80'
          } ${className}`}
        />

        {rightSlot && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
            {rightSlot}
          </div>
        )}

        {isOk && !rightSlot && (
          <CheckCircle2
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400 pointer-events-none"
          />
        )}
      </div>

      <AnimatePresence>
        {hasError && (
          <motion.p
            key="err"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="text-[11px] text-rose-400 flex items-center gap-1"
          >
            <AlertCircle size={11} className="shrink-0" />
            <span>{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PasswordField({
  label,
  error,
  touched,
  optional,
  value,
  onChange,
  onBlur,
  placeholder,
  labelRight,
  autoComplete,
}) {
  const [show, setShow] = useState(false);
  const EyeIcon = show ? EyeOff : Eye;

  return (
    <AuthField
      label={label}
      icon={Lock}
      type={show ? 'text' : 'password'}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      touched={touched}
      optional={optional}
      labelRight={labelRight}
      autoComplete={autoComplete}
      rightSlot={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="text-slate-500 hover:text-slate-300 transition-colors p-0.5"
        >
          <EyeIcon size={16} />
        </button>
      }
    />
  );
}
