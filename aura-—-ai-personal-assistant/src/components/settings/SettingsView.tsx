import React, { useState } from 'react';
import { Bell, LogOut, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';
import type { WorkCadence } from '../../types/aura';

const EMBLEM_AVATAR = '/src/assets/images/aura_brand_emblem_1795964235257.jpg';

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

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function SettingsView() {
  const {
    user,
    theme,
    setThemeMode,
    updateProfileState,
    signOut,
    pushToast,
    requestNotificationPermission,
  } = useAura();

  const [name, setName] = useState(user?.name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [workCadence, setWorkCadence] = useState<WorkCadence>(
    user?.workCadence ?? 'balanced',
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled ?? true,
  );
  const [soundEnabled, setSoundEnabled] = useState(user?.soundEnabled ?? false);
  const [privacyAiContext, setPrivacyAiContext] = useState(
    user?.privacyAiContext ?? true,
  );

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const initials = (name || user?.name || 'A')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast({ title: 'Please choose an image file', tone: 'error' });
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarUrl(dataUrl);
      pushToast({
        title: 'Photo ready',
        description: 'Click Save changes to update your profile.',
        tone: 'info',
      });
    } catch {
      pushToast({ title: 'Could not process image', tone: 'error' });
    }
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item)
        ? prev.filter((i) => i !== item)
        : prev.length < 8
          ? [...prev, item]
          : prev,
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast({ title: 'Display name is required', tone: 'error' });
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        avatarUrl,
        interests,
        workCadence,
        notificationsEnabled,
        soundEnabled,
        privacyAiContext,
      });
      updateProfileState(res.user);
      pushToast({ title: 'Profile and preferences saved', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not save settings',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotification = async () => {
    const perm = await requestNotificationPermission();
    pushToast({
      title: 'AURA reminder test',
      description:
        perm === 'granted'
          ? 'Desktop notifications and in-app alerts are active.'
          : 'In-app toast notifications are active.',
      tone: 'success',
    });
    if (perm === 'granted') {
      try {
        new Notification('AURA · Notification Test', {
          body: 'Your smart reminders are ready to alert you on time.',
        });
      } catch {
        // Ignore iframe notification restrictions
      }
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.deleteProfile();
      signOut();
      pushToast({ title: 'Account deleted', tone: 'info' });
    } catch (err) {
      pushToast({
        title: 'Could not delete account',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold">Personal profile</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Update your name, profile photo, and planning preferences.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name || 'Profile avatar'}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-900 text-lg font-semibold text-white dark:bg-violet-600">
                {initials}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Upload photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setAvatarUrl(EMBLEM_AVATAR)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Use AURA emblem
              </button>
              {avatarUrl ? (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                >
                  Reset to initials
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Display name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Account email
              </label>
              <input
                type="email"
                disabled
                value={user?.email ?? ''}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0B111D]/60 dark:text-slate-400"
              />
            </div>
          </div>

          <div className="mt-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Planning rhythm
            </label>
            <select
              value={workCadence}
              onChange={(e) => setWorkCadence(e.target.value as WorkCadence)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 sm:w-64 dark:border-slate-700 dark:bg-[#0B111D]"
            >
              <option value="focused">Focused Blocks</option>
              <option value="balanced">Balanced Flow</option>
              <option value="flexible">Flexible Rhythm</option>
            </select>
          </div>

          <div className="mt-5">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Focus areas
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const selected = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-violet-600 bg-violet-600/10 text-violet-700 dark:border-violet-500 dark:bg-violet-500/15 dark:text-violet-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B111D] dark:text-slate-400'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold">Theme preferences</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Switch between Midnight Navy dark mode and Crisp Daylight light mode.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void setThemeMode('dark')}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                theme === 'dark'
                  ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0B111D]'
              }`}
            >
              <Moon className="h-4 w-4 text-violet-500" />
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Midnight navy canvas</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void setThemeMode('light')}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                theme === 'light'
                  ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0B111D]'
              }`}
            >
              <Sun className="h-4 w-4 text-amber-500" />
              <div>
                <p className="text-sm font-medium">Light Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Clean daylight surface</p>
              </div>
            </button>
          </div>
        </section>

        {/* Notifications & Privacy */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold">
                Notifications & privacy
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Control reminder alerts and what personal context AURA reads during chat.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-3.5 w-3.5" />
              Test alert
            </button>
          </div>

          <label className="flex cursor-pointer items-start gap-3 pt-2">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600"
            />
            <div>
              <p className="text-sm font-medium">Reminder notifications</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deliver desktop and in-app notifications when scheduled reminders come due.
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600"
            />
            <div>
              <p className="text-sm font-medium">Subtle alert cues</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prefer audible system chimes alongside visual reminder notifications where supported.
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={privacyAiContext}
              onChange={(e) => setPrivacyAiContext(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600"
            />
            <div>
              <p className="text-sm font-medium">Context-aware AI assistance</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Allow AURA chat to reference your pending tasks and upcoming reminders for tailored planning.
              </p>
            </div>
          </label>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-60"
          >
            {saving ? 'Saving changes...' : 'Save changes'}
          </button>
        </div>
      </form>

      {/* Account Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-base font-semibold">Account management</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Sign out of this session or permanently delete your account and stored data.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete account
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm permanent deletion'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
