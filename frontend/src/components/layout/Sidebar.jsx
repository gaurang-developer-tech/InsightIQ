import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  Package,
  Globe,
  ChevronLeft,
  ChevronRight,
  Upload,
  LogOut,
  Settings,
  Database,
  Zap,
  Sparkles,
  SlidersHorizontal,
  TerminalSquare,
  HelpCircle,
  BookOpen,
  Target,
  Clock,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import ProfileSettingsModal from '../ProfileSettingsModal';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { to: '/', icon: HelpCircle, label: 'Questions Hub', end: true },
      { to: '/story', icon: BookOpen, label: 'Executive Story' },
      { to: '/dashboard', icon: LayoutDashboard, label: 'Standard KPI' },
      { to: '/actions', icon: Target, label: 'Action Center' },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { to: '/sales', icon: TrendingUp, label: 'Sales Analysis' },
      { to: '/customers', icon: Users, label: 'Customers' },
      { to: '/products', icon: Package, label: 'Products' },
      { to: '/regional', icon: Globe, label: 'Regional' },
    ],
  },
  {
    title: 'AI & Scenarios',
    items: [
      { to: '/ask', icon: Sparkles, label: 'Ask AI' },
      { to: '/scenario', icon: SlidersHorizontal, label: 'Simulations' },
      { to: '/workspace', icon: TerminalSquare, label: 'SQL Workspace' },
      { to: '/timeline', icon: Clock, label: 'Query History' },
    ],
  },
  {
    title: 'Data & Settings',
    items: [
      { to: '/upload', icon: Upload, label: 'Upload Data' },
      { to: '/datasets', icon: Database, label: 'Datasets' },
    ],
  },
];

export default function Sidebar({ onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate('/login', { replace: true });
  };

  return (
    <aside
      className={`relative flex flex-col shrink-0 h-screen max-h-screen overflow-hidden z-20 transition-all duration-300 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
      style={{ background: 'var(--bg-sidebar)', borderRight: '1px solid var(--border)' }}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center shrink-0">
            <Zap size={16} className="text-white" />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden"
              >
                <span className="text-sm font-bold text-white tracking-tight">InsightIQ</span>
                <p className="text-[10px] text-slate-500 leading-none mt-0.5">Business Intelligence</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 min-h-0 px-2.5 py-3 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed ? (
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider px-3 mb-2">
                {group.title}
              </p>
            ) : (
              <div className="h-px bg-slate-800/80 mx-2 mb-2" />
            )}

            <div className="space-y-0.5">
              {group.items.map(({ to, icon: Icon, label, end }) => (
                <NavLink key={to} to={to} end={end} onClick={() => onClose?.()}>
                  {({ isActive }) => (
                    <div
                      className={`nav-item ${isActive ? 'active' : ''} ${
                        collapsed ? 'justify-center px-0' : ''
                      }`}
                      title={collapsed ? label : undefined}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500'}`}
                      />
                      <AnimatePresence>
                        {!collapsed && (
                          <motion.span
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="text-sm truncate"
                          >
                            {label}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* User + Settings + Logout */}
      <div className="border-t border-slate-800 px-2.5 py-2 space-y-1 shrink-0 bg-slate-950/30">
        {user && (
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-2.5'
            } py-2 rounded-lg hover:bg-slate-800/50 transition-colors group`}
          >
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="flex items-center gap-2.5 overflow-hidden flex-1 text-left cursor-pointer"
              title={collapsed ? 'Profile Settings' : undefined}
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="overflow-hidden">
                  <p className="text-xs font-medium text-slate-300 truncate group-hover:text-white transition-colors">
                    {user.fullName || user.email}
                  </p>
                  <p className="text-[10px] text-slate-500">{user.role || 'Analyst'}</p>
                </div>
              )}
            </button>

            {!collapsed && (
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-700 rounded-md transition-colors"
                title="Profile Settings"
                aria-label="Profile Settings"
              >
                <Settings size={14} />
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className={`nav-item w-full text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
          title={collapsed ? 'Logout' : undefined}
          aria-label="Logout"
        >
          <LogOut size={16} className="shrink-0" />
          <AnimatePresence>
            {!collapsed && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        {!collapsed && (
          <div className="pt-1 pb-1 text-center">
            <a
              href="/architecture"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-[11px] text-slate-400 hover:text-slate-200 hover:underline transition-all"
            >
              Project Architecture
            </a>
          </div>
        )}
      </div>

      {/* Desktop Collapse toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((p) => !p)}
        className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-800 border border-slate-700 items-center justify-center text-slate-400 hover:text-white hover:border-blue-500 transition-all z-30"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      <ProfileSettingsModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </aside>
  );
}
