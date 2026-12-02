import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Circle,
  Clock,
  RefreshCw,
  Send,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView() {
  const {
    user,
    tasks,
    reminders,
    metrics,
    activities,
    dailySummary,
    summaryLoading,
    summaryError,
    loadingWorkspace,
    setActiveNav,
    setQuickChatPrompt,
    refreshWorkspace,
    refreshDailySummary,
    pushToast,
  } = useAura();

  const [now, setNow] = useState(() => new Date());
  const [quickInput, setQuickInput] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formattedDate = useMemo(
    () =>
      now.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    [now],
  );

  const formattedTime = useMemo(
    () =>
      now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [now],
  );

  const todayTasks = useMemo(() => {
    const pending = tasks.filter((t) => t.status === 'pending');
    return pending
      .slice()
      .sort((a, b) => {
        if (a.deadline && b.deadline) {
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        }
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        const pOrder = { high: 0, medium: 1, low: 2 };
        return pOrder[a.priority] - pOrder[b.priority];
      })
      .slice(0, 5);
  }, [tasks]);

  const upcomingReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.completed)
        .slice()
        .sort(
          (a, b) =>
            new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime(),
        )
        .slice(0, 4),
    [reminders],
  );

  const handleToggleTask = async (taskId: string, currentStatus: 'pending' | 'completed') => {
    setTogglingId(taskId);
    try {
      await api.updateTask(taskId, {
        status: currentStatus === 'completed' ? 'pending' : 'completed',
      });
      await refreshWorkspace();
      pushToast({
        title: currentStatus === 'completed' ? 'Task reopened' : 'Task completed',
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update task',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickInput.trim();
    if (!text) return;
    setQuickChatPrompt(text);
    setQuickInput('');
    setActiveNav('chat');
  };

  const greeting = getGreeting(now.getHours());

  return (
    <div className="space-y-8">
      {/* Greeting & Live Clock Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            {greeting}, {user?.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {formattedDate}
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-sm text-slate-700 dark:text-slate-300 tabular-nums">
          <Clock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <span>{formattedTime}</span>
        </div>
      </section>

      {/* 4-Column Interactive KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveNav('productivity')}
          className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-violet-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-violet-500/60"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Productivity score
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loadingWorkspace && !metrics ? '—' : `${metrics?.todayScore ?? 0}%`}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            View analytics
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('tasks')}
          className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-violet-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-violet-500/60"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed today
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {loadingWorkspace && !metrics ? '—' : metrics?.todayCompleted ?? 0}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics?.completedTasks ?? 0} total completed
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('tasks')}
          className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-violet-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-violet-500/60"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending tasks
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loadingWorkspace && !metrics ? '—' : metrics?.pendingTasks ?? 0}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics?.overdueTasks
              ? `${metrics.overdueTasks} overdue`
              : 'All deadlines on track'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('reminders')}
          className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-violet-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-violet-500/60"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Upcoming reminders
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-violet-600 dark:text-violet-400 tabular-nums">
            {loadingWorkspace && !metrics
              ? '—'
              : metrics?.upcomingRemindersCount ?? 0}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Manage schedule
          </p>
        </button>
      </section>

      {/* Main Two-Column Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Quick AI Bar + Today's Schedule + Upcoming Reminders */}
        <div className="space-y-6 lg:col-span-7">
          {/* Quick Access to AI Assistant */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Quick ask AURA
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Ask a question, plan your afternoon, or add a task in plain language.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('chat')}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 whitespace-nowrap shrink-0"
              >
                Open chat
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleQuickAsk} className="mt-4 flex gap-2">
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="e.g. Plan my top priorities for today or remind me to call Alex at 4 PM"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-700 dark:bg-[#0B111D] dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={!quickInput.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </section>

          {/* Today's Priority Schedule */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold">
                Today&apos;s focus & schedule
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-xs font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 whitespace-nowrap shrink-0"
              >
                View all tasks
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No pending tasks right now
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a task or ask AURA to organize your schedule for today.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveNav('tasks')}
                  className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-700"
                >
                  Create your first task
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todayTasks.map((task) => (
                  <li key={task.id} className="flex items-start gap-3 py-3.5">
                    <button
                      type="button"
                      disabled={togglingId === task.id}
                      onClick={() => handleToggleTask(task.id, task.status)}
                      aria-label={`Mark "${task.title}" as completed`}
                      className="mt-0.5 text-slate-400 transition hover:text-violet-600 dark:hover:text-violet-400"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : task.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                        </span>
                        {task.deadline ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Due{' '}
                              {new Date(task.deadline).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming Reminders */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold">
                Upcoming reminders
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('reminders')}
                className="text-xs font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 whitespace-nowrap shrink-0"
              >
                Open reminders
              </button>
            </div>

            {upcomingReminders.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No upcoming reminders scheduled.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {upcomingReminders.map((rem) => (
                  <li key={rem.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Bell className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {rem.title}
                        </p>
                        {rem.notes ? (
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {rem.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(rem.remindAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: AI Daily Summary + Recent Activity */}
        <div className="space-y-6 lg:col-span-5">
          {/* AI-Generated Daily Summary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold">
                  AI daily summary
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generated from your real tasks and reminders
                </p>
              </div>
              <button
                type="button"
                onClick={refreshDailySummary}
                disabled={summaryLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`}
                />
                {dailySummary ? 'Refresh' : 'Generate'}
              </button>
            </div>

            {summaryLoading ? (
              <div className="space-y-3 py-5">
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ) : summaryError ? (
              <div className="py-5">
                <p className="text-xs text-rose-600 dark:text-rose-400">{summaryError}</p>
                <button
                  type="button"
                  onClick={refreshDailySummary}
                  className="mt-3 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700"
                >
                  Retry summary
                </button>
              </div>
            ) : dailySummary ? (
              <div className="space-y-4 pt-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {dailySummary.headline}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {dailySummary.completedHighlight}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {dailySummary.remainingOverview}
                  </p>
                </div>

                {dailySummary.tomorrowSuggestions.length > 0 ? (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Suggestions
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {dailySummary.tomorrowSuggestions.map((s, idx) => (
                        <li key={idx}>· {s}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => setActiveNav('productivity')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400"
                >
                  Full summary & insights
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="py-6 text-center">
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Generate a concise AI briefing summarizing your completed work, remaining priorities, and suggested focus for tomorrow.
                </p>
                <button
                  type="button"
                  onClick={refreshDailySummary}
                  className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-700"
                >
                  Generate daily summary
                </button>
              </div>
            )}
          </section>

          {/* Recent Activity Feed */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold">Recent activity</h2>
            </div>

            {activities.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Your actions across tasks, reminders, and AI chat will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {activities.slice(0, 6).map((act) => (
                  <li key={act.id} className="flex items-start justify-between gap-3 py-3">
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {act.summary}
                    </p>
                    <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(act.createdAt).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
