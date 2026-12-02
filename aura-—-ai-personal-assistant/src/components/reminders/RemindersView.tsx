import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';
import type { ReminderItem } from '../../types/aura';

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function RemindersView() {
  const {
    user,
    reminders,
    refreshWorkspace,
    pushToast,
    requestNotificationPermission,
  } = useAura();

  const [filter, setFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReminderItem | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [remindAt, setRemindAt] = useState('');
  const [notifyBrowser, setNotifyBrowser] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  const filtered = useMemo(() => {
    return reminders.filter((r) => {
      if (filter === 'upcoming') return !r.completed;
      if (filter === 'completed') return r.completed;
      return true;
    });
  }, [reminders, filter]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setNotes('');
    const soon = new Date(Date.now() + 60 * 60 * 1000);
    setRemindAt(toLocalInput(soon.toISOString()));
    setNotifyBrowser(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (rem: ReminderItem) => {
    setEditing(rem);
    setTitle(rem.title);
    setNotes(rem.notes);
    setRemindAt(toLocalInput(rem.remindAt));
    setNotifyBrowser(rem.notifyBrowser);
    setFormError(null);
    setModalOpen(true);
  };

  const handleEnableBrowserAlerts = async () => {
    const result = await requestNotificationPermission();
    setPermissionState(result);
    if (result === 'granted') {
      pushToast({
        title: 'Browser notifications enabled',
        description: 'AURA will alert you when reminders come due.',
        tone: 'success',
      });
    } else if (result === 'denied') {
      pushToast({
        title: 'Browser permission blocked',
        description: 'In-app toast alerts will still notify you while AURA is open.',
        tone: 'info',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Reminder title is required.');
      return;
    }
    if (!remindAt) {
      setFormError('Please pick a date and time.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (notifyBrowser && permissionState === 'default') {
        const res = await requestNotificationPermission();
        setPermissionState(res);
      }
      const payload = {
        title: title.trim(),
        notes: notes.trim(),
        remindAt: new Date(remindAt).toISOString(),
        notifyBrowser,
      };
      if (editing) {
        await api.updateReminder(editing.id, payload);
        pushToast({ title: 'Reminder updated', tone: 'success' });
      } else {
        await api.createReminder(payload);
        pushToast({ title: 'Reminder scheduled', tone: 'success' });
      }
      setModalOpen(false);
      await refreshWorkspace();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save reminder.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (rem: ReminderItem) => {
    try {
      await api.updateReminder(rem.id, { completed: !rem.completed });
      await refreshWorkspace();
    } catch (err) {
      pushToast({
        title: 'Could not update reminder',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleDelete = async (rem: ReminderItem) => {
    try {
      await api.deleteReminder(rem.id);
      await refreshWorkspace();
      pushToast({ title: 'Reminder deleted', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not delete reminder',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <h1 className="font-display text-lg font-semibold">Smart reminders</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Schedule time-sensitive alerts with desktop and in-app notifications.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {permissionState === 'default' && user?.notificationsEnabled ? (
            <button
              type="button"
              onClick={handleEnableBrowserAlerts}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5" />
              Enable browser alerts
            </button>
          ) : null}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            New reminder
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#111827]">
        {(['upcoming', 'completed', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-4 py-1.5 text-xs font-medium capitalize transition whitespace-nowrap shrink-0 ${
              filter === tab
                ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Reminders List */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No {filter === 'all' ? '' : filter} reminders
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create a reminder to stay on top of meetings, deadlines, and personal routines.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700"
            >
              Schedule reminder
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((rem) => {
              const isPastDue =
                !rem.completed && new Date(rem.remindAt).getTime() < Date.now();
              return (
                <li
                  key={rem.id}
                  className="flex items-start justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggle(rem)}
                      aria-label={`Mark "${rem.title}" as ${
                        rem.completed ? 'pending' : 'completed'
                      }`}
                      className="mt-0.5 text-slate-400 transition hover:text-violet-600"
                    >
                      {rem.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          rem.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {rem.title}
                      </p>
                      {rem.notes ? (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {rem.notes}
                        </p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={`font-mono tabular-nums ${
                            isPastDue ? 'font-medium text-rose-600 dark:text-rose-400' : ''
                          }`}
                        >
                          {isPastDue ? 'Due · ' : ''}
                          {new Date(rem.remindAt).toLocaleString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {rem.notifyBrowser ? (
                            <>
                              <Bell className="h-3 w-3 text-violet-500" />
                              Browser alert on
                            </>
                          ) : (
                            <>
                              <BellOff className="h-3 w-3" />
                              Silent
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(rem)}
                      aria-label={`Edit ${rem.title}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rem)}
                      aria-label={`Delete ${rem.title}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Reminder Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold">
                {editing ? 'Edit reminder' : 'New reminder'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reminder title
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Submit internship deliverables"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Date & time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={remindAt}
                  onChange={(e) => setRemindAt(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={notifyBrowser}
                  onChange={(e) => setNotifyBrowser(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600"
                />
                Send browser notification when due
              </label>

              {formError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Schedule reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
