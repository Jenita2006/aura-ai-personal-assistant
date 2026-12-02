/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { AuraProvider, useAura } from './context/AuraContext';
import { WelcomeOnboarding } from './components/auth/WelcomeOnboarding';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { ChatView } from './components/chat/ChatView';
import { TasksView } from './components/tasks/TasksView';
import { RemindersView } from './components/reminders/RemindersView';
import { ProductivityView } from './components/productivity/ProductivityView';
import { SettingsView } from './components/settings/SettingsView';
import { ToastContainer } from './components/common/ToastContainer';

function AuraWorkspace() {
  const { user, activeNav, workspaceError, refreshWorkspace } = useAura();

  if (!user || !user.onboardingCompleted) {
    return <WelcomeOnboarding />;
  }

  return (
    <AppShell>
      {workspaceError ? (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={refreshWorkspace}
            className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      {activeNav === 'dashboard' && <DashboardView />}
      {activeNav === 'chat' && <ChatView />}
      {activeNav === 'tasks' && <TasksView />}
      {activeNav === 'reminders' && <RemindersView />}
      {activeNav === 'productivity' && <ProductivityView />}
      {activeNav === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuraProvider>
      <AuraWorkspace />
      <ToastContainer />
    </AuraProvider>
  );
}
