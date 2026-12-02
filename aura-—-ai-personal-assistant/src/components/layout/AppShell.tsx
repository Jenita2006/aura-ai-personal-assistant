import React, { useState } from 'react';
import {
  Bell,
  CheckSquare,
  LayoutDashboard,
  LineChart,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import { useAura } from '../../context/AuraContext';
import type { NavSection } from '../../types/aura';

const EMBLEM_IMAGE = '/src/assets/images/aura_brand_emblem_1795964235257.jpg';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Home', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'chat', label: 'AI Assistant', mobileLabel: 'Assistant', icon: MessageSquare },
  { id: 'tasks', label: 'My Tasks', mobileLabel: 'Tasks', icon: CheckSquare },
  { id: 'reminders', label: 'Reminders', mobileLabel: 'Reminders', icon: Bell },
  { id: 'productivity', label: 'Productivity', mobileLabel: 'Analytics', icon: LineChart },
  { id: 'settings', label: 'Profile & Settings', mobileLabel: 'Settings', icon: Settings },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Home Dashboard',
  chat: 'AI Assistant',
  tasks: 'My Tasks',
  reminders: 'Smart Reminders',
  productivity: 'Productivity & Daily Summary',
  settings: 'Profile & Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, activeNav, setActiveNav, theme, toggleTheme, signOut } = useAura();
  const [emblemError, setEmblemError] = useState(false);

  const initials = (user?.name || 'A')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200 lg:bg-white lg:px-4 lg:py-6 dark:lg:border-slate-800/80 dark:lg:bg-[#0D1320]">
        <div>
          <div className="flex items-center gap-3 px-2">
            {!emblemError ? (
              <img
                src={EMBLEM_IMAGE}
                alt="AURA emblem"
                referrerPolicy="no-referrer"
                onError={() => setEmblemError(true)}
                className="h-8 w-8 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-xs font-semibold text-white">
                A
              </div>
            )}
            <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
              AURA
            </span>
          </div>

          <nav aria-label="Primary navigation" className="mt-8 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-violet-600/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveNav('settings')}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800/60"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white dark:bg-violet-600">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {user?.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {user?.email}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Dark
                </>
              )}
            </button>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/90 px-4 py-3.5 backdrop-blur-md sm:px-8 dark:border-slate-800/80 dark:bg-[#090D16]/90">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate sm:text-lg">
              {SECTION_TITLES[activeNav]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {activeNav !== 'tasks' ? (
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveNav('chat')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask AURA
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-6 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#0D1320]/95"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                active
                  ? 'text-violet-600 dark:text-violet-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full px-0.5">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
