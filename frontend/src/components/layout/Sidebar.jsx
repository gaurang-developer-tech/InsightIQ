import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import {
  LayoutDashboard, TrendingUp, Users, Package,
  Globe, ChevronLeft, ChevronRight, Upload,
  LogOut, Settings, Database, Zap, Sparkles, SlidersHorizontal, TerminalSquare,
  HelpCircle, BookOpen, Target, Clock, Briefcase
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import ProfileSettingsModal from '../ProfileSettingsModal';

const NAV_ITEMS = [
  { to: '/',          icon: HelpCircle,         label: 'Questions Hub', end: true },
  { to: '/story',     icon: BookOpen,           label: 'Executive Story'   },
  { to: '/timeline',  icon: Clock,              label: 'Query History'     },
  { to: '/dashboard', icon: LayoutDashboard,    label: 'Standard KPI'      },
  { to: '/sales',     icon: TrendingUp,         label: 'Sales Analysis'    },
  { to: '/scenario',  icon: SlidersHorizontal,  label: 'Simulations'       },
  { to: '/workspace', icon: TerminalSquare,     label: 'SQL Workspace'     },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside
      className={`relative flex flex-col shrink-0 h-screen z-20 transition-all duration-300 ${collapsed ? 'w-20' : 'w-64'}`}
      style={{ background: 'var(--bg-sidebar)', borderRight: '1px solid var(--border)' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-slate-800">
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

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {!collapsed && (
          <p className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider px-3 mb-3">Analytics</p>
        )}
        {NAV_ITEMS.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end}>
            {({ isActive }) => (
              <div className={`nav-item ${isActive ? 'active' : ''} ${collapsed ? 'justify-center px-0' : ''}`}
                title={collapsed ? label : undefined}>
                <Icon size={18} className={isActive ? 'text-blue-400' : 'text-slate-500'} />
                <AnimatePresence>
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-sm"
                    >
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            )}
          </NavLink>
        ))}

        {!collapsed && (
          <p className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider px-3 mt-6 mb-3">Data</p>
        )}

        <NavLink to="/upload">
          {({ isActive }) => (
            <div className={`nav-item ${isActive ? 'active' : ''} ${collapsed ? 'justify-center px-0' : ''}`}
              title={collapsed ? 'Upload' : undefined}>
              <Upload size={18} className={isActive ? 'text-blue-400' : 'text-slate-500'} />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    Upload Data
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          )}
        </NavLink>
      </nav>

      {/* User + Logout */}
      <div className="border-t border-slate-800 p-2 space-y-0.5">
        {!collapsed && user && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-800/50 transition-colors group">
            <NavLink to="/datasets" className="flex items-center gap-2 overflow-hidden flex-1 cursor-pointer">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-medium text-slate-300 truncate group-hover:text-white transition-colors">{user.fullName || user.email}</p>
                <p className="text-[10px] text-slate-500">{user.role || 'Analyst'}</p>
              </div>
            </NavLink>
            <button 
              onClick={() => setIsProfileModalOpen(true)}
              className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-700 rounded-md transition-colors"
              title="Profile Settings"
            >
              <Settings size={14} />
            </button>
          </div>
        )}

        <button
          onClick={handleLogout}
          className={`nav-item w-full text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 ${collapsed ? 'justify-center px-0' : ''}`}
          title={collapsed ? 'Logout' : undefined}
          aria-label="Logout"
        >
          <LogOut size={16} />
          <AnimatePresence>
            {!collapsed && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        {!collapsed && (
          <div className="pt-2 pb-1 text-center">
            <a 
              href="/architecture" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-[10px] text-slate-600 hover:text-slate-400 hover:underline transition-all"
            >
              Project Architecture
            </a>
          </div>
        )}

      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed((p) => !p)}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-white hover:border-blue-500 transition-all z-30"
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
