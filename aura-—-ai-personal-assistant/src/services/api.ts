import type {
  ActivityLogItem,
  ConversationItem,
  DailySummaryResponse,
  MessageItem,
  ProductivityMetrics,
  ReminderItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  UserProfile,
  WorkCadence,
} from '../types/aura';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserProfile }>('/api/auth/me'),

  // Profile & Settings
  updateProfile: (
    payload: Partial<{
      name: string;
      avatarUrl: string;
      interests: string[];
      workCadence: WorkCadence;
      theme: ThemeMode;
      notificationsEnabled: boolean;
      soundEnabled: boolean;
      privacyAiContext: boolean;
      onboardingCompleted: boolean;
    }>,
  ) =>
    request<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProfile: () =>
    request<{ ok: boolean }>('/api/profile', { method: 'DELETE' }),

  // Tasks
  listTasks: () => request<{ tasks: TaskItem[] }>('/api/tasks'),

  createTask: (payload: {
    title: string;
    description?: string;
    category?: string;
    priority?: TaskPriority;
    deadline?: string | null;
    reminderAt?: string | null;
  }) =>
    request<{ task: TaskItem }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (
    taskId: string,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      priority: TaskPriority;
      deadline: string | null;
      reminderAt: string | null;
      status: TaskStatus;
    }>,
  ) =>
    request<{ task: TaskItem }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTask: (taskId: string) =>
    request<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    }),

  // Reminders
  listReminders: () => request<{ reminders: ReminderItem[] }>('/api/reminders'),

  createReminder: (payload: {
    title: string;
    notes?: string;
    remindAt: string;
    notifyBrowser?: boolean;
    taskId?: string | null;
  }) =>
    request<{ reminder: ReminderItem }>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateReminder: (
    reminderId: string,
    payload: Partial<{
      title: string;
      notes: string;
      remindAt: string;
      notifyBrowser: boolean;
      completed: boolean;
    }>,
  ) =>
    request<{ reminder: ReminderItem }>(
      `/api/reminders/${encodeURIComponent(reminderId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  deleteReminder: (reminderId: string) =>
    request<{ ok: boolean }>(
      `/api/reminders/${encodeURIComponent(reminderId)}`,
      { method: 'DELETE' },
    ),

  // Conversations & Messages
  listConversations: () =>
    request<{ conversations: ConversationItem[] }>('/api/conversations'),

  createConversation: (title?: string) =>
    request<{ conversation: ConversationItem }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  deleteConversation: (conversationId: string) =>
    request<{ ok: boolean }>(
      `/api/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' },
    ),

  clearConversations: () =>
    request<{ ok: boolean }>('/api/conversations', { method: 'DELETE' }),

  listMessages: (conversationId: string) =>
    request<{ messages: MessageItem[] }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    ),

  // AI Endpoints
  sendChat: (payload: { conversationId?: string; message: string }) =>
    request<{
      conversation: ConversationItem;
      userMessage: MessageItem;
      assistantMessage: MessageItem;
    }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  regenerateChat: (payload: {
    conversationId: string;
    assistantMessageId: string;
  }) =>
    request<{ assistantMessage: MessageItem }>('/api/ai/regenerate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  extractTask: (instruction: string) =>
    request<{
      draft: {
        title: string;
        description: string;
        category: string;
        priority: TaskPriority;
        deadline: string | null;
        reminderAt: string | null;
      };
    }>('/api/ai/extract-task', {
      method: 'POST',
      body: JSON.stringify({ instruction }),
    }),

  generateDailySummary: () =>
    request<{ summary: DailySummaryResponse }>('/api/ai/daily-summary', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  // Productivity & Activity
  getProductivity: () =>
    request<{ metrics: ProductivityMetrics }>('/api/productivity'),

  getActivity: () =>
    request<{ activities: ActivityLogItem[] }>('/api/activity'),
};
