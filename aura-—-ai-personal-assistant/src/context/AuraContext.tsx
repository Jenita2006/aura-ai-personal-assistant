import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, setAuthToken } from '../services/api';
import type {
  ActivityLogItem,
  ConversationItem,
  DailySummaryResponse,
  NavSection,
  ProductivityMetrics,
  ReminderItem,
  TaskItem,
  ThemeMode,
  UserProfile,
} from '../types/aura';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'error';
}

interface AuraContextValue {
  user: UserProfile | null;
  loadingWorkspace: boolean;
  workspaceError: string | null;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  theme: ThemeMode;
  toggleTheme: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  tasks: TaskItem[];
  reminders: ReminderItem[];
  conversations: ConversationItem[];
  metrics: ProductivityMetrics | null;
  activities: ActivityLogItem[];
  dailySummary: DailySummaryResponse | null;
  summaryLoading: boolean;
  summaryError: string | null;
  quickChatPrompt: string | null;
  setQuickChatPrompt: (prompt: string | null) => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  signInWithToken: (token: string, profile: UserProfile) => Promise<void>;
  signOut: () => void;
  updateProfileState: (profile: UserProfile) => void;
  refreshWorkspace: () => Promise<void>;
  refreshDailySummary: () => Promise<void>;
  requestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
}

const AuraContext = createContext<AuraContextValue | null>(null);

export function AuraProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [metrics, setMetrics] = useState<ProductivityMetrics | null>(null);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);

  const [dailySummary, setDailySummary] = useState<DailySummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [quickChatPrompt, setQuickChatPrompt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notifiedReminderIdsRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast],
  );

  // Sync HTML .dark class with theme state
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const refreshWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [tasksRes, remindersRes, convRes, metricsRes, activityRes] =
        await Promise.all([
          api.listTasks(),
          api.listReminders(),
          api.listConversations(),
          api.getProductivity(),
          api.getActivity(),
        ]);
      setTasks(tasksRes.tasks);
      setReminders(remindersRes.reminders);
      setConversations(convRes.conversations);
      setMetrics(metricsRes.metrics);
      setActivities(activityRes.activities);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load workspace data.';
      setWorkspaceError(msg);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  const refreshDailySummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await api.generateDailySummary();
      setDailySummary(res.summary);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate daily summary.';
      setSummaryError(msg);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const signInWithToken = useCallback(
    async (token: string, profile: UserProfile) => {
      setAuthToken(token);
      setUser(profile);
      setTheme(profile.theme);
      setActiveNav('dashboard');
      setDailySummary(null);
      await refreshWorkspace();
    },
    [refreshWorkspace],
  );

  const signOut = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setTasks([]);
    setReminders([]);
    setConversations([]);
    setMetrics(null);
    setActivities([]);
    setDailySummary(null);
    setSummaryError(null);
    setWorkspaceError(null);
    notifiedReminderIdsRef.current.clear();
  }, []);

  const updateProfileState = useCallback((profile: UserProfile) => {
    setUser(profile);
    setTheme(profile.theme);
  }, []);

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      setTheme(mode);
      if (user) {
        try {
          const res = await api.updateProfile({ theme: mode });
          setUser(res.user);
        } catch (err) {
          pushToast({
            title: 'Theme preference not saved',
            description: err instanceof Error ? err.message : 'Network error',
            tone: 'error',
          });
        }
      }
    },
    [user, pushToast],
  );

  const toggleTheme = useCallback(async () => {
    await setThemeMode(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setThemeMode]);

  const requestNotificationPermission = useCallback(async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') return 'granted';
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission;
    }
  }, []);

  // Real-time browser & in-app reminder notification checker
  useEffect(() => {
    if (!user || !user.notificationsEnabled) return;

    const checkDueReminders = () => {
      const now = Date.now();
      for (const reminder of reminders) {
        if (reminder.completed) continue;
        if (notifiedReminderIdsRef.current.has(reminder.id)) continue;

        const targetMs = new Date(reminder.remindAt).getTime();
        if (Number.isNaN(targetMs)) continue;

        // Fire when within [-90s, +30s] of scheduled time
        const diff = targetMs - now;
        if (diff <= 30_000 && diff >= -90_000) {
          notifiedReminderIdsRef.current.add(reminder.id);
          pushToast({
            title: `Reminder: ${reminder.title}`,
            description: reminder.notes || 'Scheduled for right now.',
            tone: 'info',
          });

          if (
            reminder.notifyBrowser &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`AURA · ${reminder.title}`, {
                body: reminder.notes || 'Scheduled reminder is due now.',
              });
            } catch {
              // Ignore browser notification errors inside restricted iframes
            }
          }
        }
      }
    };

    checkDueReminders();
    const interval = window.setInterval(checkDueReminders, 15_000);
    return () => window.clearInterval(interval);
  }, [user, reminders, pushToast]);

  return (
    <AuraContext.Provider
      value={{
        user,
        loadingWorkspace,
        workspaceError,
        activeNav,
        setActiveNav,
        theme,
        toggleTheme,
        setThemeMode,
        tasks,
        reminders,
        conversations,
        metrics,
        activities,
        dailySummary,
        summaryLoading,
        summaryError,
        quickChatPrompt,
        setQuickChatPrompt,
        toasts,
        pushToast,
        dismissToast,
        signInWithToken,
        signOut,
        updateProfileState,
        refreshWorkspace,
        refreshDailySummary,
        requestNotificationPermission,
      }}
    >
      {children}
    </AuraContext.Provider>
  );
}

export function useAura(): AuraContextValue {
  const ctx = useContext(AuraContext);
  if (!ctx) {
    throw new Error('useAura must be used within AuraProvider');
  }
  return ctx;
}
