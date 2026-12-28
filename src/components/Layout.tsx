import React, { useEffect, useState } from 'react';
import {
  BellRing,
  BookOpen,
  CalendarCheck2,
  Cloud,
  CloudOff,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types';
import { getCurrentMonthISO } from '../utils/date';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  mobilePrimary?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, mobilePrimary: true },
  { id: 'classes', label: 'Classes', shortLabel: 'Classes', icon: BookOpen, mobilePrimary: true },
  { id: 'students', label: 'Students', shortLabel: 'Students', icon: Users },
  { id: 'attendance', label: 'Attendance', shortLabel: 'Attend', icon: CalendarCheck2, mobilePrimary: true },
  { id: 'fees', label: 'Class Fees', shortLabel: 'Fees', icon: CreditCard, mobilePrimary: true },
  { id: 'reminders', label: 'Fee Reminders', shortLabel: 'Remind', icon: BellRing, mobilePrimary: true },
  { id: 'settings', label: 'Settings & SMS', shortLabel: 'Settings', icon: Settings },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, activeTab, setActiveTab, syncStatus, retrySync, logout } = useApp();
  const currentMonth = getCurrentMonthISO();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('maths_with_u_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('maths_with_u_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [darkMode]);

  const syncBadge =
    syncStatus === 'synced'
      ? {
          label: 'MongoDB Synced',
          short: 'Synced',
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: <Cloud className="w-3.5 h-3.5" />,
        }
      : syncStatus === 'saving' || syncStatus === 'connecting'
        ? {
            label: syncStatus === 'connecting' ? 'Connecting...' : 'Saving to DB...',
            short: 'Sync...',
            className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
            icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
          }
        : {
            label: 'Offline (tap to retry)',
            short: 'Offline',
            className: 'bg-amber-50 text-amber-800 border-amber-200',
            icon: <CloudOff className="w-3.5 h-3.5" />,
          };

  // Badge count for pending fee reminders this month
  const pendingFeesCount = state.students.reduce((count, stu) => {
    const rec = state.fees.find(
      (f) => f.classId === stu.classId && f.studentId === stu.id && f.month === currentMonth
    );
    if (!rec || rec.status !== 'paid') return count + 1;
    return count;
  }, 0);

  const mobileNav = NAV_ITEMS.filter((item) => item.mobilePrimary);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 md:fixed md:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-sm shadow-indigo-200 shrink-0">
            <img src="/icon.svg" alt="Maths with U" className="w-10 h-10 rounded-xl" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-lg text-slate-900 leading-tight truncate">
              {state.profile.appName}
            </h1>
            <p className="text-xs text-slate-500 truncate">{state.profile.teacherName}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge = item.id === 'reminders' && pendingFeesCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5 shrink-0" />
                  {item.label}
                </span>
                {showBadge && (
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {pendingFeesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={retrySync}
            title="Sync with MongoDB Atlas"
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${syncBadge.className}`}
          >
            {syncBadge.icon}
            {syncBadge.label}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
              title="Toggle Dark Mode"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 pt-safe">
        <div className="flex items-center justify-between px-4 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img src="/icon.svg" alt="Maths with U" className="w-8 h-8 rounded-lg shadow-sm" />
            <div className="text-left leading-tight">
              <div className="font-display font-extrabold text-base text-slate-900">
                {state.profile.appName}
              </div>
              <div className="text-[11px] text-slate-500">{state.profile.teacherName}</div>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={retrySync}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${syncBadge.className}`}
            >
              {syncBadge.icon}
              <span>{syncBadge.short}</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle dark mode"
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              aria-label="Students"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Settings"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 lg:pl-72 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe">
        <div className="grid grid-cols-5 h-16">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge = item.id === 'reminders' && pendingFeesCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`relative p-1 rounded-xl transition-colors ${
                    active ? 'bg-indigo-50' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {showBadge && (
                    <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                      {pendingFeesCount > 99 ? '99+' : pendingFeesCount}
                    </span>
                  )}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
