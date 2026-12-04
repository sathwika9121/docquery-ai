import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, Bot, FolderOpen, Settings, Search, Sun, Moon, Monitor,
  Globe, PanelLeftClose, PanelLeftOpen, Menu, X, LogOut, FileText, User
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import ErrorBoundary from './ErrorBoundary';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import api from '../api/client';

export default function Layout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, preferences, updatePreferences, logout, toasts } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { to: '/documents/my', label: t('myDocuments'), icon: FolderOpen },
    { to: '/assistant', label: t('aiAssistant'), icon: Bot },
    { to: '/settings', label: t('profileSettings'), icon: Settings }
  ];

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/api/dashboard/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res.data);
        setSearchOpen(true);
      } catch (_) {}
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(preferences.theme || 'system') + 1) % order.length];
    updatePreferences({ theme: next });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200/80 dark:border-slate-800">
          <BrandLogo compact={collapsed} />
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/20'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800">
          {!collapsed && user && (
            <div className="mb-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs font-bold truncate">{user.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">{user.department} · EMPLOYEE</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t('logout')}</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl relative">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => searchResults && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchOpen && searchResults && (
                <div
                  onMouseLeave={() => setSearchOpen(false)}
                  className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 z-50 max-h-80 overflow-y-auto space-y-3"
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Documents ({searchResults.documents?.length || 0})
                    </p>
                    {searchResults.documents?.length === 0 ? (
                      <p className="text-xs text-slate-500">No matching documents</p>
                    ) : (
                      searchResults.documents?.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => { setSearchOpen(false); navigate('/documents/my'); }}
                          className="w-full text-left p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-start gap-2.5"
                        >
                          <FileText className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{d.originalName}</p>
                            <p className="text-[11px] text-slate-500 truncate">{d.snippet}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Employees ({searchResults.employees?.length || 0})
                    </p>
                    {searchResults.employees?.map((emp) => (
                      <div key={emp.id} className="p-1.5 flex items-center gap-2 text-xs">
                        <User className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold">{emp.fullName}</span>
                        <span className="text-slate-500">({emp.email})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
              <Globe className="h-3.5 w-3.5 text-blue-600" />
              <select
                aria-label="Application Language"
                value={preferences.applicationLanguage || 'en'}
                onChange={(e) => {
                  const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === e.target.value);
                  updatePreferences({
                    applicationLanguage: e.target.value,
                    ...(langObj ? { voiceLanguage: langObj.voiceCode } : {})
                  });
                }}
                className="bg-transparent font-medium focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900">
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={cycleTheme}
              title={`Theme: ${preferences.theme} (click to switch)`}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              {preferences.theme === 'dark' ? (
                <Moon className="h-4 w-4 text-violet-400" />
              ) : preferences.theme === 'light' ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Monitor className="h-4 w-4 text-blue-500" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-xl shadow-xl border text-xs font-medium backdrop-blur-md transition-all ${
              toast.type === 'error'
                ? 'bg-rose-950/90 border-rose-700 text-rose-100'
                : 'bg-slate-900/95 border-blue-500/40 text-white'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
