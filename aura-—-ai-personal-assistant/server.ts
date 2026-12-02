import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  clearAllConversations,
  computeProductivityMetrics,
  createConversation,
  createMessage,
  createReminder,
  createTask,
  createUser,
  deleteConversation,
  deleteMessageAndFollowing,
  deleteReminder,
  deleteTask,
  deleteUserAccount,
  getConversation,
  getTask,
  getUserByEmail,
  getUserById,
  listConversations,
  listMessages,
  listRecentActivity,
  listReminders,
  listTasks,
  updateConversationTitle,
  updateReminder,
  updateTask,
  updateUserProfile,
} from './server/db.ts';
import {
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  extractTaskDraftFromInstruction,
  generateAuraChatReply,
  generateDailySummaryFromData,
} from './server/ai.ts';
import type { TaskPriority, TaskStatus, ThemeMode, WorkCadence } from './src/types/aura.ts';

const PORT = Number(process.env.PORT || 3000);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isNonEmptyString(val: unknown, maxLen = 200): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function isValidIsoOrNull(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val !== 'string') return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function isSafeAvatarUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return trimmed.length < 300;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 350_000;
  }
  return false;
}

function formatAiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: msg };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI quota limit reached. Please try again shortly or check Settings > Secrets.',
    };
  }
  if (msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 502,
      message: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return { status: 502, message: 'Unable to reach AI assistant right now. Please try again.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    try {
      const { email, password, name } = req.body ?? {};
      if (!isNonEmptyString(email, 160) || !EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }
      if (!isNonEmptyString(name, 80)) {
        res.status(400).json({ error: 'Please enter your name.' });
        return;
      }

      const existing = getUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const user = createUser({ email, passwordHash, name });
      const token = signAuthToken(user.id);
      res.status(201).json({ token, user });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Failed to create account.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!isNonEmptyString(email, 160) || typeof password !== 'string' || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const record = getUserByEmail(email);
      if (!record || !verifyPassword(password, record.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken(record.id);
      res.json({ token, user: record.profile });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user });
  });

  // --- Profile & Settings ---
  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const updates: Parameters<typeof updateUserProfile>[1] = {};

      if (body.name !== undefined) {
        if (!isNonEmptyString(body.name, 80)) {
          res.status(400).json({ error: 'Name must be between 1 and 80 characters.' });
          return;
        }
        updates.name = body.name;
      }

      if (body.avatarUrl !== undefined) {
        if (!isSafeAvatarUrl(body.avatarUrl)) {
          res.status(400).json({ error: 'Invalid avatar image format or size.' });
          return;
        }
        updates.avatarUrl = body.avatarUrl;
      }

      if (body.interests !== undefined) {
        if (
          !Array.isArray(body.interests) ||
          body.interests.some((i: unknown) => typeof i !== 'string' || i.trim().length > 40)
        ) {
          res.status(400).json({ error: 'Invalid interests list.' });
          return;
        }
        updates.interests = body.interests.map((i: string) => i.trim()).filter(Boolean);
      }

      if (body.workCadence !== undefined) {
        if (!['focused', 'balanced', 'flexible'].includes(body.workCadence)) {
          res.status(400).json({ error: 'Invalid work cadence.' });
          return;
        }
        updates.workCadence = body.workCadence as WorkCadence;
      }

      if (body.theme !== undefined) {
        if (!['light', 'dark'].includes(body.theme)) {
          res.status(400).json({ error: 'Invalid theme preference.' });
          return;
        }
        updates.theme = body.theme as ThemeMode;
      }

      if (typeof body.notificationsEnabled === 'boolean') {
        updates.notificationsEnabled = body.notificationsEnabled;
      }
      if (typeof body.soundEnabled === 'boolean') {
        updates.soundEnabled = body.soundEnabled;
      }
      if (typeof body.privacyAiContext === 'boolean') {
        updates.privacyAiContext = body.privacyAiContext;
      }
      if (typeof body.onboardingCompleted === 'boolean') {
        updates.onboardingCompleted = body.onboardingCompleted;
      }

      const user = updateUserProfile(req.userId!, updates);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.delete('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const deleted = deleteUserAccount(req.userId!);
    if (!deleted) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Tasks ---
  app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
    const tasks = listTasks(req.userId!);
    res.json({ tasks });
  });

  app.post('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const { title, description, category, priority, deadline, reminderAt } = req.body ?? {};
      if (!isNonEmptyString(title, 160)) {
        res.status(400).json({ error: 'Task title is required (max 160 characters).' });
        return;
      }
      if (description !== undefined && (typeof description !== 'string' || description.length > 1500)) {
        res.status(400).json({ error: 'Description is too long.' });
        return;
      }
      if (priority !== undefined && !['low', 'medium', 'high'].includes(priority)) {
        res.status(400).json({ error: 'Priority must be low, medium, or high.' });
        return;
      }

      const parsedDeadline = isValidIsoOrNull(deadline);
      if (deadline && !parsedDeadline) {
        res.status(400).json({ error: 'Invalid deadline date.' });
        return;
      }
      const parsedReminder = isValidIsoOrNull(reminderAt);
      if (reminderAt && !parsedReminder) {
        res.status(400).json({ error: 'Invalid reminder date.' });
        return;
      }

      const task = createTask(req.userId!, {
        title,
        description: typeof description === 'string' ? description : '',
        category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'Personal',
        priority: (priority as TaskPriority) ?? 'medium',
        deadline: parsedDeadline,
        reminderAt: parsedReminder,
      });
      res.status(201).json({ task });
    } catch (error) {
      console.error('Create task error:', error);
      res.status(500).json({ error: 'Failed to create task.' });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const taskId = String(req.params.id);
      const existing = getTask(req.userId!, taskId);
      if (!existing) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      const body = req.body ?? {};
      const updates: Parameters<typeof updateTask>[2] = {};

      if (body.title !== undefined) {
        if (!isNonEmptyString(body.title, 160)) {
          res.status(400).json({ error: 'Task title cannot be empty.' });
          return;
        }
        updates.title = body.title;
      }
      if (body.description !== undefined) {
        if (typeof body.description !== 'string' || body.description.length > 1500) {
          res.status(400).json({ error: 'Invalid task description.' });
          return;
        }
        updates.description = body.description;
      }
      if (body.category !== undefined) {
        if (typeof body.category !== 'string' || body.category.trim().length > 40) {
          res.status(400).json({ error: 'Invalid category.' });
          return;
        }
        updates.category = body.category;
      }
      if (body.priority !== undefined) {
        if (!['low', 'medium', 'high'].includes(body.priority)) {
          res.status(400).json({ error: 'Invalid priority.' });
          return;
        }
        updates.priority = body.priority as TaskPriority;
      }
      if (body.status !== undefined) {
        if (!['pending', 'completed'].includes(body.status)) {
          res.status(400).json({ error: 'Invalid status.' });
          return;
        }
        updates.status = body.status as TaskStatus;
      }
      if (body.deadline !== undefined) {
        const d = isValidIsoOrNull(body.deadline);
        if (body.deadline && !d) {
          res.status(400).json({ error: 'Invalid deadline.' });
          return;
        }
        updates.deadline = d;
      }
      if (body.reminderAt !== undefined) {
        const r = isValidIsoOrNull(body.reminderAt);
        if (body.reminderAt && !r) {
          res.status(400).json({ error: 'Invalid reminder time.' });
          return;
        }
        updates.reminderAt = r;
      }

      const task = updateTask(req.userId!, taskId, updates);
      res.json({ task });
    } catch (error) {
      console.error('Update task error:', error);
      res.status(500).json({ error: 'Failed to update task.' });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const deleted = deleteTask(req.userId!, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Reminders ---
  app.get('/api/reminders', requireAuth, (req: AuthenticatedRequest, res) => {
    const reminders = listReminders(req.userId!);
    res.json({ reminders });
  });

  app.post('/api/reminders', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const { title, notes, remindAt, notifyBrowser, taskId } = req.body ?? {};
      if (!isNonEmptyString(title, 160)) {
        res.status(400).json({ error: 'Reminder title is required.' });
        return;
      }
      const parsedRemindAt = isValidIsoOrNull(remindAt);
      if (!parsedRemindAt) {
        res.status(400).json({ error: 'A valid reminder date and time is required.' });
        return;
      }
      if (notes !== undefined && (typeof notes !== 'string' || notes.length > 800)) {
        res.status(400).json({ error: 'Notes cannot exceed 800 characters.' });
        return;
      }

      const reminder = createReminder(req.userId!, {
        title,
        notes: typeof notes === 'string' ? notes : '',
        remindAt: parsedRemindAt,
        notifyBrowser: typeof notifyBrowser === 'boolean' ? notifyBrowser : true,
        taskId: typeof taskId === 'string' ? taskId : null,
      });
      res.status(201).json({ reminder });
    } catch (error) {
      console.error('Create reminder error:', error);
      res.status(500).json({ error: 'Failed to create reminder.' });
    }
  });

  app.patch('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const updates: Parameters<typeof updateReminder>[2] = {};

      if (body.title !== undefined) {
        if (!isNonEmptyString(body.title, 160)) {
          res.status(400).json({ error: 'Reminder title cannot be empty.' });
          return;
        }
        updates.title = body.title;
      }
      if (body.notes !== undefined) {
        if (typeof body.notes !== 'string' || body.notes.length > 800) {
          res.status(400).json({ error: 'Invalid reminder notes.' });
          return;
        }
        updates.notes = body.notes;
      }
      if (body.remindAt !== undefined) {
        const parsed = isValidIsoOrNull(body.remindAt);
        if (!parsed) {
          res.status(400).json({ error: 'Invalid reminder date and time.' });
          return;
        }
        updates.remindAt = parsed;
      }
      if (typeof body.notifyBrowser === 'boolean') {
        updates.notifyBrowser = body.notifyBrowser;
      }
      if (typeof body.completed === 'boolean') {
        updates.completed = body.completed;
      }

      const reminder = updateReminder(req.userId!, String(req.params.id), updates);
      if (!reminder) {
        res.status(404).json({ error: 'Reminder not found.' });
        return;
      }
      res.json({ reminder });
    } catch (error) {
      console.error('Update reminder error:', error);
      res.status(500).json({ error: 'Failed to update reminder.' });
    }
  });

  app.delete('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const deleted = deleteReminder(req.userId!, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Reminder not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Conversations & Messages ---
  app.get('/api/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
    const conversations = listConversations(req.userId!);
    res.json({ conversations });
  });

  app.post('/api/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : 'New Conversation';
    const conversation = createConversation(req.userId!, title);
    res.status(201).json({ conversation });
  });

  app.delete('/api/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const deleted = deleteConversation(req.userId!, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
    clearAllConversations(req.userId!);
    res.json({ ok: true });
  });

  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const conv = getConversation(req.userId!, String(req.params.id));
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const messages = listMessages(req.userId!, conv.id);
    res.json({ messages });
  });

  // --- AI Routes ---
  app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { conversationId, message } = req.body ?? {};
      if (!isNonEmptyString(message, 4000)) {
        res.status(400).json({ error: 'Message cannot be empty (max 4000 characters).' });
        return;
      }

      const user = getUserById(req.userId!);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      let conv =
        typeof conversationId === 'string' && conversationId
          ? getConversation(req.userId!, conversationId)
          : null;
      if (!conv) {
        conv = createConversation(req.userId!, message.trim().slice(0, 48));
      }

      const historyBefore = listMessages(req.userId!, conv.id);
      const userMsg = createMessage(req.userId!, conv.id, 'user', message.trim(), []);

      const tasks = listTasks(req.userId!);
      const reminders = listReminders(req.userId!);

      const aiResult = await generateAuraChatReply({
        user,
        history: historyBefore,
        userMessage: userMsg.content,
        tasks,
        reminders,
        nowIso: new Date().toISOString(),
      });

      if (conv.title === 'New Conversation' && aiResult.suggestedTitle) {
        updateConversationTitle(req.userId!, conv.id, aiResult.suggestedTitle);
      }

      const assistantMsg = createMessage(
        req.userId!,
        conv.id,
        'assistant',
        aiResult.reply,
        aiResult.suggestedActions,
      );

      const updatedConv = getConversation(req.userId!, conv.id)!;
      res.json({
        conversation: updatedConv,
        userMessage: userMsg,
        assistantMessage: assistantMsg,
      });
    } catch (error) {
      console.error('AI chat error:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/regenerate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { conversationId, assistantMessageId } = req.body ?? {};
      if (!isNonEmptyString(conversationId, 128) || !isNonEmptyString(assistantMessageId, 128)) {
        res.status(400).json({ error: 'conversationId and assistantMessageId are required.' });
        return;
      }

      const conv = getConversation(req.userId!, conversationId);
      if (!conv) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      const allMsgs = listMessages(req.userId!, conv.id);
      const targetIdx = allMsgs.findIndex(
        (m) => m.id === assistantMessageId && m.role === 'assistant',
      );
      if (targetIdx <= 0) {
        res.status(400).json({ error: 'Cannot find an assistant response to regenerate.' });
        return;
      }

      // Find preceding user message
      let lastUserIdx = targetIdx - 1;
      while (lastUserIdx >= 0 && allMsgs[lastUserIdx].role !== 'user') {
        lastUserIdx -= 1;
      }
      if (lastUserIdx < 0) {
        res.status(400).json({ error: 'No preceding user prompt found.' });
        return;
      }

      const promptMessage = allMsgs[lastUserIdx];
      const priorHistory = allMsgs.slice(0, lastUserIdx);

      const user = getUserById(req.userId!);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const aiResult = await generateAuraChatReply({
        user,
        history: priorHistory,
        userMessage: promptMessage.content,
        tasks: listTasks(req.userId!),
        reminders: listReminders(req.userId!),
        nowIso: new Date().toISOString(),
      });

      deleteMessageAndFollowing(req.userId!, conv.id, assistantMessageId);
      const regeneratedMsg = createMessage(
        req.userId!,
        conv.id,
        'assistant',
        aiResult.reply,
        aiResult.suggestedActions,
      );

      res.json({ assistantMessage: regeneratedMsg });
    } catch (error) {
      console.error('AI regenerate error:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/extract-task', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { instruction } = req.body ?? {};
      if (!isNonEmptyString(instruction, 600)) {
        res.status(400).json({ error: 'Please enter a natural-language task instruction.' });
        return;
      }
      const draft = await extractTaskDraftFromInstruction({
        instruction: instruction.trim(),
        nowIso: new Date().toISOString(),
      });
      res.json({ draft });
    } catch (error) {
      console.error('Extract task error:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/daily-summary', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = getUserById(req.userId!);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const tasks = listTasks(req.userId!);
      const reminders = listReminders(req.userId!);
      const metrics = computeProductivityMetrics(req.userId!);

      const summary = await generateDailySummaryFromData({
        user,
        tasks,
        reminders,
        metrics,
        nowIso: new Date().toISOString(),
      });
      res.json({ summary });
    } catch (error) {
      console.error('Daily summary error:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Productivity & Activity ---
  app.get('/api/productivity', requireAuth, (req: AuthenticatedRequest, res) => {
    const metrics = computeProductivityMetrics(req.userId!);
    res.json({ metrics });
  });

  app.get('/api/activity', requireAuth, (req: AuthenticatedRequest, res) => {
    const activities = listRecentActivity(req.userId!, 20);
    res.json({ activities });
  });

  // --- Vite Dev / Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AURA server:', err);
  process.exit(1);
});
