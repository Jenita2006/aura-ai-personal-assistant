export type ThemeMode = 'light' | 'dark';
export type WorkCadence = 'focused' | 'balanced' | 'flexible';
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type NavSection =
  | 'dashboard'
  | 'chat'
  | 'tasks'
  | 'reminders'
  | 'productivity'
  | 'settings';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  interests: string[];
  workCadence: WorkCadence;
  theme: ThemeMode;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  privacyAiContext: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  deadline: string | null;
  reminderAt: string | null;
  status: TaskStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderItem {
  id: string;
  userId: string;
  title: string;
  notes: string;
  remindAt: string;
  notifyBrowser: boolean;
  completed: boolean;
  completedAt: string | null;
  taskId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SuggestedTaskAction {
  kind: 'task';
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  deadline: string | null;
  reminderAt: string | null;
}

export interface SuggestedReminderAction {
  kind: 'reminder';
  title: string;
  notes: string;
  remindAt: string;
}

export type SuggestedAction = SuggestedTaskAction | SuggestedReminderAction;

export interface ConversationItem {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview?: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedActions: SuggestedAction[];
  createdAt: string;
}

export interface ActivityLogItem {
  id: string;
  userId: string;
  actionType: string;
  summary: string;
  entityId: string | null;
  createdAt: string;
}

export interface DailyProductivityPoint {
  date: string;
  label: string;
  completed: number;
  created: number;
}

export interface WeekdayProductivityPoint {
  weekday: string;
  completed: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  completed: number;
  pending: number;
}

export interface ProductivityMetrics {
  todayScore: number;
  todayCompleted: number;
  todayCreated: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionPercentage: number;
  upcomingRemindersCount: number;
  completedRemindersCount: number;
  weeklyCompleted: number;
  monthlyCompleted: number;
  mostProductiveDay: string | null;
  weeklyTrend: DailyProductivityPoint[];
  monthlyTrend: DailyProductivityPoint[];
  weekdayDistribution: WeekdayProductivityPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface DailySummaryResponse {
  generatedAt: string;
  headline: string;
  completedHighlight: string;
  remainingOverview: string;
  focusPriorities: string[];
  productivityObservation: string;
  tomorrowSuggestions: string[];
  metricsSnapshot: {
    todayCompleted: number;
    pendingTasks: number;
    overdueTasks: number;
    upcomingRemindersCount: number;
    todayScore: number;
  };
}
