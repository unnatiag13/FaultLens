import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  ChevronDown,
  Search,
  Bell,
  Check,
  AlertTriangle,
  Flame,
  PlusCircle,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { experimentService } from '../../services/experimentService';

export function Topbar({ setMobileOpen }) {
  const { applications, selectedApp, setSelectedAppId } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [appDropdownOpen, setAppDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState([]);

  // Notifications are derived from the user's real recent experiments —
  // no placeholder alerts.
  useEffect(() => {
    let isMounted = true;
    experimentService
      .getExperiments()
      .then((exps) => {
        if (!isMounted || !Array.isArray(exps)) return;
        setNotifications(
          exps.slice(0, 3).map((exp) => ({
            id: exp.id,
            title:
              exp.status === 'Running'
                ? `${exp.targetServiceName || exp.name} Fault Active`
                : `${exp.targetServiceName || exp.name} Experiment ${exp.status}`,
            desc: `${exp.faultType} injection${
              exp.status === 'Running' ? ' in isolated sandbox.' : ` — ${exp.result || 'completed'}.`
            }`,
            type: exp.status === 'Running' ? 'critical' : exp.severity === 'Critical' || exp.severity === 'High' ? 'warning' : 'info',
            time: exp.date || 'Recent',
          }))
        );
      })
      .catch(() => {
        if (isMounted) setNotifications([]);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/applications/${selectedApp?.id || ''}/graph?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-lg border-b border-stone-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left side: Mobile menu toggle + Application Selector */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 lg:hidden"
          aria-label="Open mobile menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Application Selector */}
        <div className="relative">
          <button
            onClick={() => setAppDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:border-brand-primary/50 text-left transition-colors text-xs shadow-sm"
          >
            <div className="flex flex-col">
              <span className="text-[10px] text-stone-400 uppercase font-mono tracking-wider font-semibold">Active Application</span>
              <div className="flex items-center gap-1.5 font-semibold text-stone-700">
                <span className="truncate max-w-[140px] sm:max-w-[200px]">{selectedApp?.name || 'Select Application'}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0 ml-1" />
          </button>

          {/* Application Selector Dropdown */}
          {appDropdownOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setAppDropdownOpen(false)} />
              <div className="absolute left-0 mt-1.5 w-72 bg-white border border-stone-200 rounded-2xl shadow-elevated z-40 p-1.5 animate-fade-in">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold text-stone-400 uppercase font-mono tracking-wider border-b border-stone-100">
                  Switch Target Application
                </div>
                <div className="py-1 space-y-0.5">
                  {applications.map((app) => (
                    <button
                      key={app.id}
                      onClick={() => {
                        setSelectedAppId(app.id);
                        setAppDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-xs transition-colors text-left ${
                        selectedApp?.id === app.id
                          ? 'bg-orange-50 text-stone-800 font-medium border border-orange-200/60'
                          : 'text-stone-600 hover:bg-stone-50 hover:text-stone-800'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-medium">{app.name}</p>
                        <p className="text-[10px] text-stone-400 font-mono truncate">{app.servicesCount} services • {app.environment.split(' ')[0]}</p>
                      </div>
                      {selectedApp?.id === app.id && <Check className="w-4 h-4 text-brand-primary shrink-0" />}
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 mt-1 border-t border-stone-100">
                  <button
                    onClick={() => {
                      setAppDropdownOpen(false);
                      navigate('/applications/new');
                    }}
                    className="w-full flex items-center gap-2 p-2 rounded-xl text-xs text-brand-primary hover:bg-orange-50 transition-colors"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>+ Connect New Application</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Middle: Quick Search */}
      <div className="hidden sm:flex flex-1 max-w-md mx-4">
        <form onSubmit={handleSearchSubmit} className="w-full relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-300" />
          <input
            type="text"
            placeholder="Search service, topology node, or experiment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700 placeholder-stone-400 focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 transition-all"
          />
        </form>
      </div>

      {/* Right side: Notifications + Quick Action + User */}
      <div className="flex items-center gap-3">
        {/* Quick Launch Chaos Button */}
        <button
          onClick={() => navigate('/experiments/new')}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 border border-orange-200/60 text-brand-primary text-xs font-medium transition-colors"
        >
          <Flame className="w-3.5 h-3.5" />
          <span>New Experiment</span>
        </button>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => setNotifDropdownOpen((prev) => !prev)}
            className="relative p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-primary animate-pulse" />
          </button>

          {notifDropdownOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setNotifDropdownOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-80 bg-white border border-stone-200 rounded-2xl shadow-elevated z-40 p-2 animate-fade-in">
                <div className="px-2 py-1.5 flex items-center justify-between border-b border-stone-100">
                  <span className="text-xs font-semibold text-stone-700">Incident Signals</span>
                  <span className="text-[10px] font-mono text-brand-primary bg-orange-50 px-1.5 py-0.5 rounded-md border border-orange-200">{notifications.length} Recent</span>
                </div>
                <div className="py-1 space-y-1">
                  {notifications.length === 0 && (
                    <div className="p-3 text-xs text-stone-400 font-mono text-center">
                      No experiment signals yet. Run a chaos test to see incident updates here.
                    </div>
                  )}
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        setNotifDropdownOpen(false);
                        navigate('/analysis/root-cause');
                      }}
                      className="p-2 rounded-xl hover:bg-stone-50 cursor-pointer transition-colors text-xs"
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-medium text-stone-700">{n.title}</span>
                        <span className="text-[10px] text-stone-400 font-mono">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-stone-500">{n.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* User avatar */}
        <div className="flex items-center gap-2 pl-2 border-l border-stone-200">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-primary to-amber-500 text-white text-xs font-bold flex items-center justify-center">
            {user?.avatar || 'D'}
          </div>
          <span className="hidden xl:inline text-xs font-medium text-stone-600 truncate max-w-[100px]">
            {user?.name || 'Developer'}
          </span>
        </div>
      </div>
    </header>
  );
}
