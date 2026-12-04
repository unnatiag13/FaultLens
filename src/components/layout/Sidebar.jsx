import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  GitFork,
  Flame,
  HelpCircle,
  Sparkles,
  History,
  Settings,
  LogOut,
  User,
  Shield,
  ExternalLink,
  ChevronRight,
  Bot,
  CircleCheck,
  CircleSlash
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { aiService } from '../../services/aiService';

export function Sidebar({ mobileOpen = false, setMobileOpen = () => {} }) {
  const { user, logout } = useAuth();
  const { selectedApp } = useApp();
  const navigate = useNavigate();
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [aiStatus, setAiStatus] = useState({ enabled: false, keyConfigured: false, model: null });

  // Load Gemini AI integration status when the settings modal is opened.
  useEffect(() => {
    if (!showSettings) return;
    let isMounted = true;
    aiService.getAiStatus().then((status) => {
      if (isMounted) setAiStatus(status);
    });
    return () => {
      isMounted = false;
    };
  }, [showSettings]);

  const navItems = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Applications', to: '/applications', icon: Layers },
    { label: 'Dependency Graph', to: `/applications/${selectedApp?.id || ''}/graph`, icon: GitFork },
    { label: 'Experiments', to: '/experiments', icon: Flame },
    { label: 'Root Cause', to: '/analysis/root-cause', icon: HelpCircle },
    { label: 'AI Remediation', to: '/remediation', icon: Sparkles },
    { label: 'History', to: '/history', icon: History },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-stone-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Logo */}
        <div className="h-16 px-5 border-b border-stone-200 flex items-center justify-between">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-primary to-amber-500 flex items-center justify-center shadow-sm">
              <GitFork className="w-4 h-4 text-white rotate-90" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm tracking-tight text-stone-800">
                FAULT<span className="text-brand-primary">LENS</span>
              </span>
              <span className="text-[10px] text-stone-400 font-mono tracking-wider">RESILIENCE MISSION CTRL</span>
            </div>
          </NavLink>
        </div>

        {/* Navigation list */}
        <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
            Control Center
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-50 to-amber-50 text-stone-800 border border-orange-200/60 shadow-sm font-semibold'
                      : 'text-stone-500 hover:text-stone-700 hover:bg-stone-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-primary' : 'text-stone-400'}`} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {isActive && (
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-primary shadow-[0_0_6px_rgba(232,119,58,0.6)]" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Isolation Environment Safety Indicator */}
        <div className="mx-3 mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-[11px] text-emerald-700">
          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium text-[11px] leading-tight text-emerald-700">Sandbox Isolation</p>
            <p className="text-[10px] text-emerald-500 truncate">Production Bypass Safe</p>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-stone-200 space-y-1">
          <button
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-stone-500 hover:text-stone-700 hover:bg-stone-50 transition-colors"
          >
            <Settings className="w-4 h-4 text-stone-400" />
            <span>Platform Settings</span>
          </button>

          <button
            onClick={() => setShowProfile(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-stone-500 hover:text-stone-700 hover:bg-stone-50 transition-colors"
          >
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-brand-primary to-amber-500 text-[10px] font-bold text-white flex items-center justify-center">
              {user?.avatar || 'D'}
            </div>
            <div className="flex-1 text-left truncate">
              <p className="text-xs text-stone-700 font-medium truncate">{user?.name || 'Developer'}</p>
              <p className="text-[10px] text-stone-400 truncate">{user?.role || 'SRE Engineer'}</p>
            </div>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Backdrop for mobile */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-20 bg-stone-900/20 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Settings Modal */}
      <Modal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        title="FaultLens Platform Settings"
        subtitle="Manage chaos test execution boundaries, FastAPI endpoints, and container runtimes."
        footer={
          <Button size="sm" onClick={() => setShowSettings(false)}>
            Done
          </Button>
        }
      >
        <div className="space-y-4 text-xs text-stone-600">
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <h4 className="font-semibold text-stone-700">Execution Safety Policy</h4>
            <p className="text-stone-500">
              FaultLens automatically restricts fault injections to verified isolated environments (Docker Compose networks and designated test clusters). Production endpoints are blocked by default.
            </p>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <h4 className="font-semibold text-stone-700">Backend API URL</h4>
            <div className="flex items-center gap-2 font-mono text-[11px] text-stone-500 bg-white px-3 py-1.5 rounded-lg border border-stone-200">
              <span className="text-brand-primary">FastAPI Gateway (proxied via /api)</span>
              <span className="text-stone-400">(Auto-detected)</span>
            </div>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-stone-700 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-brand-primary" />
                <span>AI Remediation Engine (Google Gemini)</span>
              </h4>
              {aiStatus.enabled ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  <CircleCheck className="w-3 h-3" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                  <CircleSlash className="w-3 h-3" />
                  Not Configured
                </span>
              )}
            </div>
            <p className="text-stone-500">
              Model: <span className="font-mono text-amber-600 font-medium">{aiStatus.model || 'Not configured'}</span>
            </p>
            {aiStatus.enabled ? (
              <p className="text-[11px] text-stone-400">
                Root Cause Analysis narratives and remediation patches are enhanced by Gemini. Deterministic fallback remains active for every request.
              </p>
            ) : (
              <p className="text-[11px] text-stone-400">
                Set the <code className="font-mono text-rose-600">GEMINI_API_KEY</code> environment variable (or create <code className="font-mono">backend/.env</code>) to enable Gemini-powered RCA and AI remediation. The platform continues to run with its built-in deterministic engine until then.
              </p>
            )}
            <p className="text-[11px] text-stone-400">
              Autonomous production code deployment is permanently disabled. All AI output requires developer sign-off.
            </p>
          </div>
        </div>
      </Modal>

      {/* Profile Modal */}
      <Modal
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
        title="Developer Profile"
        subtitle="Active user credentials and engineering permissions."
        footer={
          <Button size="sm" variant="secondary" onClick={() => setShowProfile(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-4 bg-stone-50 rounded-xl border border-stone-200">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-primary to-amber-500 text-white font-bold text-base flex items-center justify-center">
              {user?.avatar || 'D'}
            </div>
            <div>
              <h4 className="text-sm font-semibold text-stone-800">{user?.name}</h4>
              <p className="text-xs text-stone-500">{user?.email}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-orange-50 text-brand-primary font-mono border border-orange-200">
                  {user?.role}
                </span>
                <span className="text-[10px] text-stone-400 font-mono">Team: {user?.team}</span>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
