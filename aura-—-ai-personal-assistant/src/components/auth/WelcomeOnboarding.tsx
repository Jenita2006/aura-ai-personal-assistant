import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  CalendarCheck2,
  Check,
  LineChart,
  MessageSquare,
  Moon,
  Sun,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';
import type { ThemeMode, WorkCadence } from '../../types/aura';

const HERO_IMAGE = '/src/assets/images/aura_welcome_hero_1795964235162.jpg';
const EMBLEM_IMAGE = '/src/assets/images/aura_brand_emblem_1795964235257.jpg';

const INTEREST_OPTIONS = [
  'Deep Work',
  'Software & Product',
  'Study & Research',
  'Health & Habits',
  'Writing & Notes',
  'Finance & Admin',
  'Creative Projects',
  'Daily Errands',
];

const CADENCE_OPTIONS: Array<{
  id: WorkCadence;
  title: string;
  summary: string;
}> = [
  {
    id: 'focused',
    title: 'Focused Blocks',
    summary: 'Structured priorities and minimal distractions during work hours.',
  },
  {
    id: 'balanced',
    title: 'Balanced Flow',
    summary: 'Steady mix of deep tasks, reminders, and daily check-ins.',
  },
  {
    id: 'flexible',
    title: 'Flexible Rhythm',
    summary: 'Adaptive planning that adjusts to changing schedules.',
  },
];

export function WelcomeOnboarding() {
  const {
    user,
    theme,
    toggleTheme,
    setThemeMode,
    signInWithToken,
    updateProfileState,
    pushToast,
    requestNotificationPermission,
  } = useAura();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  // Onboarding state when authenticated and onboardingCompleted === false
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(user?.name ?? '');
  const [cadence, setCadence] = useState<WorkCadence>(user?.workCadence ?? 'balanced');
  const [interests, setInterests] = useState<string[]>(
    user?.interests.length ? user.interests : ['Deep Work', 'Daily Errands'],
  );
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(theme);
  const [notificationsOptIn, setNotificationsOptIn] = useState(true);
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authMode === 'register' && name.trim().length < 2) {
      setAuthError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }

    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        const res = await api.register({ name: name.trim(), email: email.trim(), password });
        setDisplayName(res.user.name);
        await signInWithToken(res.token, res.user);
      } else {
        const res = await api.login({ email: email.trim(), password });
        setDisplayName(res.user.name);
        await signInWithToken(res.token, res.user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item)
        ? prev.filter((x) => x !== item)
        : prev.length < 8
          ? [...prev, item]
          : prev,
    );
  };

  const handleCompleteOnboarding = async () => {
    if (!displayName.trim()) {
      pushToast({ title: 'Name is required', tone: 'error' });
      return;
    }
    setSavingOnboarding(true);
    try {
      if (notificationsOptIn) {
        await requestNotificationPermission();
      }
      const res = await api.updateProfile({
        name: displayName.trim(),
        workCadence: cadence,
        interests,
        theme: selectedTheme,
        notificationsEnabled: notificationsOptIn,
        onboardingCompleted: true,
      });
      updateProfileState(res.user);
      pushToast({
        title: `Welcome to AURA, ${res.user.name}`,
        description: 'Your personal workspace is ready.',
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not save preferences',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSavingOnboarding(false);
    }
  };

  // Personalized Onboarding Screen (post-signup)
  if (user && !user.onboardingCompleted) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
        <div className="mx-auto max-w-2xl">
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {!emblemError ? (
                <img
                  src={EMBLEM_IMAGE}
                  alt="AURA emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600 text-sm font-semibold text-white">
                  A
                </div>
              )}
              <span className="font-display text-lg font-semibold tracking-tight">
                AURA
              </span>
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Step {step} of 3
            </div>
          </div>

          <motion.div
            key={step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#111827]"
          >
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight">
                    Personalize your workspace
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Tell AURA how to address you and how you prefer to structure your day.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Preferred name
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    maxLength={80}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-700 dark:bg-[#0B111D] dark:text-slate-100"
                  />
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Daily planning rhythm
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {CADENCE_OPTIONS.map((option) => {
                      const active = cadence === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setCadence(option.id)}
                          className={`rounded-xl border p-4 text-left transition ${
                            active
                              ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                              : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0B111D] dark:hover:border-slate-700'
                          }`}
                        >
                          <p className="text-sm font-semibold">{option.title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {option.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={!displayName.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight">
                    Select your focus areas
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    AURA uses these areas to tailor suggestions, task categories, and daily briefings.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {INTEREST_OPTIONS.map((item) => {
                    const selected = interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleInterest(item)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                          selected
                            ? 'border-violet-600 bg-violet-600/10 text-violet-700 dark:border-violet-500 dark:bg-violet-500/15 dark:text-violet-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0B111D] dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate">{item}</span>
                        {selected ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight">
                    Appearance & alerts
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Choose your default visual theme and reminder notification preferences.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTheme('dark');
                      void setThemeMode('dark');
                    }}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                      selectedTheme === 'dark'
                        ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0B111D]'
                    }`}
                  >
                    <Moon className="h-5 w-5 text-violet-500 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Midnight Navy</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Low-glare dark workspace
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTheme('light');
                      void setThemeMode('light');
                    }}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                      selectedTheme === 'light'
                        ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0B111D]'
                    }`}
                  >
                    <Sun className="h-5 w-5 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Crisp Daylight</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        High-clarity light canvas
                      </p>
                    </div>
                  </button>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <input
                    type="checkbox"
                    checked={notificationsOptIn}
                    onChange={(e) => setNotificationsOptIn(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
                  />
                  <div>
                    <p className="text-sm font-medium">Enable reminder alerts</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Show desktop notifications and in-app banners when scheduled reminders are due.
                    </p>
                  </div>
                </label>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteOnboarding}
                    disabled={savingOnboarding}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {savingOnboarding ? 'Saving workspace...' : 'Enter AURA'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // Welcome + Sign In / Create Account Screen
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-7xl lg:grid-cols-12">
        {/* Left Auth & Brand Column */}
        <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-6 lg:px-14">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {!emblemError ? (
                <img
                  src={EMBLEM_IMAGE}
                  alt="AURA emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600 text-sm font-semibold text-white">
                  A
                </div>
              )}
              <span className="font-display text-lg font-semibold tracking-tight">
                AURA
              </span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Light mode
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Dark mode
                </>
              )}
            </button>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="mx-auto my-10 w-full max-w-md"
          >
            <h1 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Your calm, intelligent workspace for everyday clarity.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Organize tasks, schedule timely reminders, converse naturally with AI, and track real daily progress in one unified assistant.
            </p>

            {/* Auth Segmented Switch */}
            <div className="mt-8 inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  authMode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  authMode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Sign in
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {authMode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
                />
              </div>

              {authError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  {authError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-60"
              >
                {authLoading
                  ? authMode === 'register'
                    ? 'Creating workspace...'
                    : 'Signing in...'
                  : authMode === 'register'
                    ? 'Create AURA account'
                    : 'Sign in to AURA'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </motion.div>

          <p className="text-xs text-slate-500 dark:text-slate-500">
            Personal data is isolated per account and stored persistently on your workspace server.
          </p>
        </div>

        {/* Right Showcase Column */}
        <div className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:border-l lg:border-slate-200 lg:bg-[#0D1322] lg:p-10 dark:lg:border-slate-800">
          <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]">
            {!heroError ? (
              <img
                src={HERO_IMAGE}
                alt="Architectural translucent navy and violet glass composition"
                referrerPolicy="no-referrer"
                onError={() => setHeroError(true)}
                className="h-80 w-full object-cover"
              />
            ) : (
              <div className="flex h-80 w-full items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#090D16] p-8">
                <p className="font-display text-lg font-medium text-slate-200">
                  AURA Personal Assistant
                </p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090D16]/90 via-[#090D16]/25 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6">
              <p className="font-display text-lg font-semibold text-white">
                Designed for daily execution
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Turn natural conversation into structured plans, timely reminders, and measurable progress.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#111827]/90 p-4">
              <MessageSquare className="h-4 w-4 text-violet-400" />
              <p className="mt-3 text-sm font-medium text-white">Contextual AI Chat</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Plan your day, draft notes, and convert instructions into confirmed tasks.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#111827]/90 p-4">
              <CalendarCheck2 className="h-4 w-4 text-violet-400" />
              <p className="mt-3 text-sm font-medium text-white">Smart Task Planner</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                List and calendar views with priorities, deadlines, categories, and instant search.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#111827]/90 p-4">
              <Bell className="h-4 w-4 text-violet-400" />
              <p className="mt-3 text-sm font-medium text-white">Timely Reminders</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Schedule alerts with real browser notifications and completion tracking.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#111827]/90 p-4">
              <LineChart className="h-4 w-4 text-violet-400" />
              <p className="mt-3 text-sm font-medium text-white">Real Analytics</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Productivity trends and AI daily briefings computed directly from your activity.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
