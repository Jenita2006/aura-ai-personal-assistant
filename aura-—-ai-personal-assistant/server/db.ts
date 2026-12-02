import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  ActivityLogItem,
  ConversationItem,
  MessageItem,
  ProductivityMetrics,
  ReminderItem,
  SuggestedAction,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  UserProfile,
  WorkCadence,
} from '../src/types/aura.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'aura.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar_url TEXT NOT NULL DEFAULT '',
    interests_json TEXT NOT NULL DEFAULT '[]',
    work_cadence TEXT NOT NULL DEFAULT 'balanced',
    theme TEXT NOT NULL DEFAULT 'dark',
    notifications_enabled INTEGER NOT NULL DEFAULT 1,
    sound_enabled INTEGER NOT NULL DEFAULT 0,
    privacy_ai_context INTEGER NOT NULL DEFAULT 1,
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Personal',
    priority TEXT NOT NULL DEFAULT 'medium',
    deadline TEXT,
    reminder_at TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    remind_at TEXT NOT NULL,
    notify_browser INTEGER NOT NULL DEFAULT 1,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    task_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    suggested_actions_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    entity_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, remind_at);
  CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at);
  CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id, created_at);
`);

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  avatar_url: string;
  interests_json: string;
  work_cadence: string;
  theme: string;
  notifications_enabled: number;
  sound_enabled: number;
  privacy_ai_context: number;
  onboarding_completed: number;
  created_at: string;
  updated_at: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  deadline: string | null;
  reminder_at: string | null;
  status: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ReminderRow {
  id: string;
  user_id: string;
  title: string;
  notes: string;
  remind_at: string;
  notify_browser: number;
  completed: number;
  completed_at: string | null;
  task_id: string | null;
  created_at: string;
  updated_at: string;
}

interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  last_message_preview?: string | null;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  user_id: string;
  role: string;
  content: string;
  suggested_actions_json: string;
  created_at: string;
}

interface ActivityRow {
  id: string;
  user_id: string;
  action_type: string;
  summary: string;
  entity_id: string | null;
  created_at: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapUserRow(row: UserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url || '',
    interests: safeJsonParse<string[]>(row.interests_json, []),
    workCadence: (row.work_cadence as WorkCadence) || 'balanced',
    theme: (row.theme as ThemeMode) || 'dark',
    notificationsEnabled: Boolean(row.notifications_enabled),
    soundEnabled: Boolean(row.sound_enabled),
    privacyAiContext: Boolean(row.privacy_ai_context),
    onboardingCompleted: Boolean(row.onboarding_completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTaskRow(row: TaskRow): TaskItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: (row.priority as TaskPriority) || 'medium',
    deadline: row.deadline,
    reminderAt: row.reminder_at,
    status: (row.status as TaskStatus) || 'pending',
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReminderRow(row: ReminderRow): ReminderItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    notes: row.notes,
    remindAt: row.remind_at,
    notifyBrowser: Boolean(row.notify_browser),
    completed: Boolean(row.completed),
    completedAt: row.completed_at,
    taskId: row.task_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapConversationRow(row: ConversationRow): ConversationItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastMessagePreview: row.last_message_preview ?? undefined,
  };
}

function mapMessageRow(row: MessageRow): MessageItem {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    userId: row.user_id,
    role: row.role === 'assistant' ? 'assistant' : 'user',
    content: row.content,
    suggestedActions: safeJsonParse<SuggestedAction[]>(row.suggested_actions_json, []),
    createdAt: row.created_at,
  };
}

function mapActivityRow(row: ActivityRow): ActivityLogItem {
  return {
    id: row.id,
    userId: row.user_id,
    actionType: row.action_type,
    summary: row.summary,
    entityId: row.entity_id,
    createdAt: row.created_at,
  };
}

export function logActivity(
  userId: string,
  actionType: string,
  summary: string,
  entityId: string | null = null,
): void {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO activity_logs (id, user_id, action_type, summary, entity_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, actionType, summary.slice(0, 240), entityId, now);
}

export function getUserByEmail(email: string): (UserRow & { profile: UserProfile }) | null {
  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.toLowerCase().trim()) as UserRow | undefined;
  if (!row) return null;
  return { ...row, profile: mapUserRow(row) };
}

export function getUserById(userId: string): UserProfile | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function createUser(input: {
  email: string;
  passwordHash: string;
  name: string;
}): UserProfile {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, name, avatar_url, interests_json,
      work_cadence, theme, notifications_enabled, sound_enabled,
      privacy_ai_context, onboarding_completed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, '', '[]', 'balanced', 'dark', 1, 0, 1, 0, ?, ?)`,
  ).run(id, input.email.toLowerCase().trim(), input.passwordHash, input.name.trim(), now, now);

  logActivity(id, 'account_created', 'Created AURA personal assistant workspace', id);
  return getUserById(id)!;
}

export function updateUserProfile(
  userId: string,
  updates: Partial<{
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
): UserProfile | null {
  const current = getUserById(userId);
  if (!current) return null;

  const now = new Date().toISOString();
  const next = {
    name: updates.name !== undefined ? updates.name.trim() : current.name,
    avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : current.avatarUrl,
    interestsJson: JSON.stringify(
      updates.interests !== undefined ? updates.interests.slice(0, 12) : current.interests,
    ),
    workCadence: updates.workCadence ?? current.workCadence,
    theme: updates.theme ?? current.theme,
    notificationsEnabled:
      updates.notificationsEnabled !== undefined
        ? updates.notificationsEnabled
          ? 1
          : 0
        : current.notificationsEnabled
          ? 1
          : 0,
    soundEnabled:
      updates.soundEnabled !== undefined
        ? updates.soundEnabled
          ? 1
          : 0
        : current.soundEnabled
          ? 1
          : 0,
    privacyAiContext:
      updates.privacyAiContext !== undefined
        ? updates.privacyAiContext
          ? 1
          : 0
        : current.privacyAiContext
          ? 1
          : 0,
    onboardingCompleted:
      updates.onboardingCompleted !== undefined
        ? updates.onboardingCompleted
          ? 1
          : 0
        : current.onboardingCompleted
          ? 1
          : 0,
  };

  db.prepare(
    `UPDATE users SET
      name = ?,
      avatar_url = ?,
      interests_json = ?,
      work_cadence = ?,
      theme = ?,
      notifications_enabled = ?,
      sound_enabled = ?,
      privacy_ai_context = ?,
      onboarding_completed = ?,
      updated_at = ?
    WHERE id = ?`,
  ).run(
    next.name,
    next.avatarUrl,
    next.interestsJson,
    next.workCadence,
    next.theme,
    next.notificationsEnabled,
    next.soundEnabled,
    next.privacyAiContext,
    next.onboardingCompleted,
    now,
    userId,
  );

  return getUserById(userId);
}

export function deleteUserAccount(userId: string): boolean {
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  return Number(result.changes) > 0;
}

export function listTasks(userId: string): TaskItem[] {
  const rows = db
    .prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as unknown as TaskRow[];
  return rows.map(mapTaskRow);
}

export function getTask(userId: string, taskId: string): TaskItem | null {
  const row = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(taskId, userId) as TaskRow | undefined;
  return row ? mapTaskRow(row) : null;
}

export function createTask(
  userId: string,
  input: {
    title: string;
    description?: string;
    category?: string;
    priority?: TaskPriority;
    deadline?: string | null;
    reminderAt?: string | null;
  },
): TaskItem {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const title = input.title.trim();
  const description = (input.description ?? '').trim();
  const category = (input.category ?? 'Personal').trim() || 'Personal';
  const priority: TaskPriority = input.priority ?? 'medium';
  const deadline = input.deadline ? input.deadline : null;
  const reminderAt = input.reminderAt ? input.reminderAt : null;

  db.prepare(
    `INSERT INTO tasks (
      id, user_id, title, description, category, priority,
      deadline, reminder_at, status, completed_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?)`,
  ).run(id, userId, title, description, category, priority, deadline, reminderAt, now, now);

  if (reminderAt) {
    createReminder(userId, {
      title: `Task reminder: ${title}`,
      notes: description,
      remindAt: reminderAt,
      notifyBrowser: true,
      taskId: id,
    });
  }

  logActivity(userId, 'task_created', `Added task "${title}"`, id);
  return getTask(userId, id)!;
}

export function updateTask(
  userId: string,
  taskId: string,
  updates: Partial<{
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    deadline: string | null;
    reminderAt: string | null;
    status: TaskStatus;
  }>,
): TaskItem | null {
  const existing = getTask(userId, taskId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextStatus = updates.status ?? existing.status;
  let nextCompletedAt = existing.completedAt;
  if (updates.status !== undefined && updates.status !== existing.status) {
    nextCompletedAt = updates.status === 'completed' ? now : null;
  }

  const nextTitle = updates.title !== undefined ? updates.title.trim() : existing.title;
  db.prepare(
    `UPDATE tasks SET
      title = ?,
      description = ?,
      category = ?,
      priority = ?,
      deadline = ?,
      reminder_at = ?,
      status = ?,
      completed_at = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?`,
  ).run(
    nextTitle,
    updates.description !== undefined ? updates.description.trim() : existing.description,
    updates.category !== undefined ? updates.category.trim() || 'Personal' : existing.category,
    updates.priority ?? existing.priority,
    updates.deadline !== undefined ? updates.deadline : existing.deadline,
    updates.reminderAt !== undefined ? updates.reminderAt : existing.reminderAt,
    nextStatus,
    nextCompletedAt,
    now,
    taskId,
    userId,
  );

  if (updates.status && updates.status !== existing.status) {
    logActivity(
      userId,
      updates.status === 'completed' ? 'task_completed' : 'task_reopened',
      updates.status === 'completed'
        ? `Completed task "${nextTitle}"`
        : `Reopened task "${nextTitle}"`,
      taskId,
    );
  } else {
    logActivity(userId, 'task_updated', `Updated task "${nextTitle}"`, taskId);
  }

  return getTask(userId, taskId);
}

export function deleteTask(userId: string, taskId: string): boolean {
  const existing = getTask(userId, taskId);
  if (!existing) return false;
  const result = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(taskId, userId);
  if (Number(result.changes) > 0) {
    logActivity(userId, 'task_deleted', `Deleted task "${existing.title}"`, taskId);
    return true;
  }
  return false;
}

export function listReminders(userId: string): ReminderItem[] {
  const rows = db
    .prepare('SELECT * FROM reminders WHERE user_id = ? ORDER BY remind_at ASC')
    .all(userId) as unknown as ReminderRow[];
  return rows.map(mapReminderRow);
}

export function getReminder(userId: string, reminderId: string): ReminderItem | null {
  const row = db
    .prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?')
    .get(reminderId, userId) as ReminderRow | undefined;
  return row ? mapReminderRow(row) : null;
}

export function createReminder(
  userId: string,
  input: {
    title: string;
    notes?: string;
    remindAt: string;
    notifyBrowser?: boolean;
    taskId?: string | null;
  },
): ReminderItem {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const title = input.title.trim();
  db.prepare(
    `INSERT INTO reminders (
      id, user_id, title, notes, remind_at, notify_browser,
      completed, completed_at, task_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`,
  ).run(
    id,
    userId,
    title,
    (input.notes ?? '').trim(),
    input.remindAt,
    input.notifyBrowser === false ? 0 : 1,
    input.taskId ?? null,
    now,
    now,
  );

  logActivity(userId, 'reminder_created', `Scheduled reminder "${title}"`, id);
  return getReminder(userId, id)!;
}

export function updateReminder(
  userId: string,
  reminderId: string,
  updates: Partial<{
    title: string;
    notes: string;
    remindAt: string;
    notifyBrowser: boolean;
    completed: boolean;
  }>,
): ReminderItem | null {
  const existing = getReminder(userId, reminderId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextCompleted = updates.completed !== undefined ? updates.completed : existing.completed;
  let nextCompletedAt = existing.completedAt;
  if (updates.completed !== undefined && updates.completed !== existing.completed) {
    nextCompletedAt = updates.completed ? now : null;
  }

  const nextTitle = updates.title !== undefined ? updates.title.trim() : existing.title;
  db.prepare(
    `UPDATE reminders SET
      title = ?,
      notes = ?,
      remind_at = ?,
      notify_browser = ?,
      completed = ?,
      completed_at = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?`,
  ).run(
    nextTitle,
    updates.notes !== undefined ? updates.notes.trim() : existing.notes,
    updates.remindAt ?? existing.remindAt,
    updates.notifyBrowser !== undefined
      ? updates.notifyBrowser
        ? 1
        : 0
      : existing.notifyBrowser
        ? 1
        : 0,
    nextCompleted ? 1 : 0,
    nextCompletedAt,
    now,
    reminderId,
    userId,
  );

  if (updates.completed !== undefined && updates.completed !== existing.completed) {
    logActivity(
      userId,
      updates.completed ? 'reminder_completed' : 'reminder_reopened',
      updates.completed
        ? `Completed reminder "${nextTitle}"`
        : `Reopened reminder "${nextTitle}"`,
      reminderId,
    );
  } else {
    logActivity(userId, 'reminder_updated', `Updated reminder "${nextTitle}"`, reminderId);
  }

  return getReminder(userId, reminderId);
}

export function deleteReminder(userId: string, reminderId: string): boolean {
  const existing = getReminder(userId, reminderId);
  if (!existing) return false;
  const result = db
    .prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?')
    .run(reminderId, userId);
  if (Number(result.changes) > 0) {
    logActivity(userId, 'reminder_deleted', `Deleted reminder "${existing.title}"`, reminderId);
    return true;
  }
  return false;
}

export function listConversations(userId: string): ConversationItem[] {
  const rows = db
    .prepare(
      `SELECT c.*, (
         SELECT m.content FROM messages m
         WHERE m.conversation_id = c.id
         ORDER BY m.created_at DESC
         LIMIT 1
       ) AS last_message_preview
       FROM conversations c
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`,
    )
    .all(userId) as unknown as ConversationRow[];
  return rows.map(mapConversationRow);
}

export function getConversation(userId: string, conversationId: string): ConversationItem | null {
  const row = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
    .get(conversationId, userId) as ConversationRow | undefined;
  return row ? mapConversationRow(row) : null;
}

export function createConversation(userId: string, title = 'New Conversation'): ConversationItem {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, userId, title.trim() || 'New Conversation', now, now);
  return getConversation(userId, id)!;
}

export function updateConversationTitle(
  userId: string,
  conversationId: string,
  title: string,
): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    title.trim().slice(0, 80) || 'Conversation',
    now,
    conversationId,
    userId,
  );
}

export function touchConversation(userId: string, conversationId: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?').run(
    now,
    conversationId,
    userId,
  );
}

export function deleteConversation(userId: string, conversationId: string): boolean {
  const result = db
    .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
    .run(conversationId, userId);
  return Number(result.changes) > 0;
}

export function clearAllConversations(userId: string): void {
  db.prepare('DELETE FROM conversations WHERE user_id = ?').run(userId);
  logActivity(userId, 'chat_cleared', 'Cleared AI assistant conversation history', null);
}

export function listMessages(userId: string, conversationId: string): MessageItem[] {
  const rows = db
    .prepare(
      `SELECT * FROM messages
       WHERE conversation_id = ? AND user_id = ?
       ORDER BY created_at ASC`,
    )
    .all(conversationId, userId) as unknown as MessageRow[];
  return rows.map(mapMessageRow);
}

export function createMessage(
  userId: string,
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  suggestedActions: SuggestedAction[] = [],
): MessageItem {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO messages (
      id, conversation_id, user_id, role, content, suggested_actions_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, conversationId, userId, role, content, JSON.stringify(suggestedActions), now);
  touchConversation(userId, conversationId);
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as unknown as MessageRow;
  return mapMessageRow(row);
}

export function deleteMessageAndFollowing(
  userId: string,
  conversationId: string,
  messageId: string,
): boolean {
  const target = db
    .prepare('SELECT created_at FROM messages WHERE id = ? AND conversation_id = ? AND user_id = ?')
    .get(messageId, conversationId, userId) as { created_at: string } | undefined;
  if (!target) return false;
  db.prepare(
    'DELETE FROM messages WHERE conversation_id = ? AND user_id = ? AND created_at >= ?',
  ).run(conversationId, userId, target.created_at);
  return true;
}

export function listRecentActivity(userId: string, limit = 15): ActivityLogItem[] {
  const rows = db
    .prepare(
      `SELECT * FROM activity_logs
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(userId, limit) as unknown as ActivityRow[];
  return rows.map(mapActivityRow);
}

function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeProductivityMetrics(userId: string): ProductivityMetrics {
  const tasks = listTasks(userId);
  const reminders = listReminders(userId);
  const now = new Date();
  const todayKey = toLocalDateKey(now);

  const totalTasks = tasks.length;
  const completedTasksList = tasks.filter((t) => t.status === 'completed');
  const pendingTasksList = tasks.filter((t) => t.status === 'pending');

  const todayCompleted = completedTasksList.filter(
    (t) => t.completedAt && toLocalDateKey(t.completedAt) === todayKey,
  ).length;
  const todayCreated = tasks.filter((t) => toLocalDateKey(t.createdAt) === todayKey).length;

  const overdueTasks = pendingTasksList.filter((t) => {
    if (!t.deadline) return false;
    const dl = new Date(t.deadline);
    return !Number.isNaN(dl.getTime()) && dl.getTime() < now.getTime();
  }).length;

  const upcomingRemindersCount = reminders.filter((r) => !r.completed).length;
  const completedRemindersCount = reminders.filter((r) => r.completed).length;
  const todayCompletedReminders = reminders.filter(
    (r) => r.completed && r.completedAt && toLocalDateKey(r.completedAt) === todayKey,
  ).length;

  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasksList.length / totalTasks) * 100) : 0;

  // Build 7-day and 30-day real trends
  const buildTrend = (days: number) => {
    const points = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = toLocalDateKey(d);
      const label =
        days <= 7
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const completed = completedTasksList.filter(
        (t) => t.completedAt && toLocalDateKey(t.completedAt) === key,
      ).length;
      const created = tasks.filter((t) => toLocalDateKey(t.createdAt) === key).length;
      points.push({ date: key, label, completed, created });
    }
    return points;
  };

  const weeklyTrend = buildTrend(7);
  const monthlyTrend = buildTrend(30);

  const weeklyCompleted = weeklyTrend.reduce((sum, p) => sum + p.completed, 0);
  const monthlyCompleted = monthlyTrend.reduce((sum, p) => sum + p.completed, 0);

  // Real weekday distribution across all completed tasks
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const t of completedTasksList) {
    if (t.completedAt) {
      const d = new Date(t.completedAt);
      if (!Number.isNaN(d.getTime())) {
        weekdayCounts[d.getDay()] += 1;
      }
    }
  }
  const weekdayOrder = [1, 2, 3, 4, 5, 6, 0]; // Mon -> Sun
  const weekdayDistribution = weekdayOrder.map((idx) => ({
    weekday: weekdayNames[idx],
    completed: weekdayCounts[idx],
  }));

  let mostProductiveDay: string | null = null;
  let maxDayCount = 0;
  for (const item of weekdayDistribution) {
    if (item.completed > maxDayCount) {
      maxDayCount = item.completed;
      mostProductiveDay = item.weekday;
    }
  }

  // Real category breakdown
  const catMap = new Map<string, { total: number; completed: number; pending: number }>();
  for (const t of tasks) {
    const entry = catMap.get(t.category) ?? { total: 0, completed: 0, pending: 0 };
    entry.total += 1;
    if (t.status === 'completed') entry.completed += 1;
    else entry.pending += 1;
    catMap.set(t.category, entry);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, counts]) => ({ category, ...counts }))
    .sort((a, b) => b.total - a.total);

  // Deterministic productivity score (0-100) strictly from real data
  const dueTodayOrActive = pendingTasksList.filter(
    (t) => !t.deadline || toLocalDateKey(t.deadline) <= todayKey,
  ).length;
  const todayUnitsDone = todayCompleted + todayCompletedReminders;
  const todayDenominator = todayUnitsDone + dueTodayOrActive;

  let todayScore = 0;
  if (totalTasks > 0 || reminders.length > 0) {
    const dailyRatio = todayDenominator > 0 ? todayUnitsDone / todayDenominator : 1;
    const overallRatio = totalTasks > 0 ? completedTasksList.length / totalTasks : 0;
    const overduePenalty = Math.min(20, overdueTasks * 5);
    todayScore = Math.max(
      0,
      Math.min(100, Math.round(dailyRatio * 65 + overallRatio * 35 - overduePenalty)),
    );
  }

  return {
    todayScore,
    todayCompleted,
    todayCreated,
    totalTasks,
    completedTasks: completedTasksList.length,
    pendingTasks: pendingTasksList.length,
    overdueTasks,
    completionPercentage,
    upcomingRemindersCount,
    completedRemindersCount,
    weeklyCompleted,
    monthlyCompleted,
    mostProductiveDay,
    weeklyTrend,
    monthlyTrend,
    weekdayDistribution,
    categoryBreakdown,
  };
}
