import { GoogleGenAI, Type } from '@google/genai';
import type {
  DailySummaryResponse,
  MessageItem,
  ProductivityMetrics,
  ReminderItem,
  SuggestedAction,
  TaskItem,
  TaskPriority,
  UserProfile,
} from '../src/types/aura.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizePriority(value: unknown): TaskPriority {
  if (value === 'high' || value === 'low' || value === 'medium') return value;
  return 'medium';
}

function safeIsoOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function generateAuraChatReply(params: {
  user: UserProfile;
  history: MessageItem[];
  userMessage: string;
  tasks: TaskItem[];
  reminders: ReminderItem[];
  nowIso: string;
}): Promise<{ reply: string; suggestedActions: SuggestedAction[]; suggestedTitle?: string }> {
  const ai = getAiClient();
  const { user, history, userMessage, tasks, reminders, nowIso } = params;

  const contextBlock = user.privacyAiContext
    ? [
        `User Name: ${user.name}`,
        `Interests: ${user.interests.join(', ') || 'General productivity'}`,
        `Preferred Cadence: ${user.workCadence}`,
        `Pending Tasks (${tasks.filter((t) => t.status === 'pending').length}):`,
        ...tasks
          .filter((t) => t.status === 'pending')
          .slice(0, 12)
          .map(
            (t) =>
              `- [${t.priority.toUpperCase()}] ${t.title} (Category: ${t.category}${t.deadline ? `, Due: ${t.deadline}` : ''})`,
          ),
        `Upcoming Reminders (${reminders.filter((r) => !r.completed).length}):`,
        ...reminders
          .filter((r) => !r.completed)
          .slice(0, 8)
          .map((r) => `- ${r.title} at ${r.remindAt}`),
      ].join('\n')
    : `User Name: ${user.name}\nPrivacy mode enabled: personal task/reminder context omitted.`;

  const transcript = history
    .slice(-12)
    .map((m) => `${m.role === 'user' ? 'User' : 'AURA'}: ${m.content}`)
    .join('\n\n');

  const systemInstruction = [
    `You are AURA, a calm, intelligent, practical personal assistant helping ${user.name} organize their day, manage tasks, set reminders, brainstorm, write clearly, and improve productivity.`,
    `Current server timestamp (ISO): ${nowIso}.`,
    `User context:\n${contextBlock}`,
    `Rules:`,
    `1. Be concise, thoughtful, actionable, and grounded only in the real user context provided. Never invent fake tasks, meetings, or completed metrics.`,
    `2. If the user asks to create a task, schedule something, or be reminded of something (e.g., "Remind me to finish my report tomorrow at 10 AM"), acknowledge the draft clearly in your reply and populate suggestedTasks and/or suggestedReminders with accurate ISO-8601 timestamps resolved relative to ${nowIso} so the user can confirm saving them.`,
    `3. If no task or reminder creation is requested, return empty arrays for suggestedTasks and suggestedReminders.`,
    `4. Also provide a short 2-5 word conversationTitle summarizing the topic if helpful.`,
  ].join('\n\n');

  const prompt = transcript
    ? `Conversation so far:\n${transcript}\n\nLatest user message:\n${userMessage}`
    : userMessage;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: 'The helpful natural-language assistant response.',
          },
          conversationTitle: {
            type: Type.STRING,
            description: 'Short 2 to 5 word title for this conversation.',
          },
          suggestedTasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                category: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
                deadline: { type: Type.STRING },
                reminderAt: { type: Type.STRING },
              },
              required: ['title', 'description', 'category', 'priority'],
            },
          },
          suggestedReminders: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                notes: { type: Type.STRING },
                remindAt: { type: Type.STRING },
              },
              required: ['title', 'notes', 'remindAt'],
            },
          },
        },
        required: ['reply', 'suggestedTasks', 'suggestedReminders'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('The AI model returned an empty response. Please try again.');
  }

  let parsed: {
    reply?: string;
    conversationTitle?: string;
    suggestedTasks?: Array<{
      title?: string;
      description?: string;
      category?: string;
      priority?: string;
      deadline?: string;
      reminderAt?: string;
    }>;
    suggestedReminders?: Array<{
      title?: string;
      notes?: string;
      remindAt?: string;
    }>;
  };

  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { reply: rawText, suggestedActions: [] };
  }

  const suggestedActions: SuggestedAction[] = [];

  for (const t of parsed.suggestedTasks ?? []) {
    if (t.title && t.title.trim()) {
      suggestedActions.push({
        kind: 'task',
        title: t.title.trim().slice(0, 140),
        description: (t.description ?? '').trim().slice(0, 500),
        category: (t.category ?? 'Personal').trim().slice(0, 40) || 'Personal',
        priority: normalizePriority(t.priority),
        deadline: safeIsoOrNull(t.deadline),
        reminderAt: safeIsoOrNull(t.reminderAt),
      });
    }
  }

  for (const r of parsed.suggestedReminders ?? []) {
    const remindAt = safeIsoOrNull(r.remindAt);
    if (r.title && r.title.trim() && remindAt) {
      suggestedActions.push({
        kind: 'reminder',
        title: r.title.trim().slice(0, 140),
        notes: (r.notes ?? '').trim().slice(0, 400),
        remindAt,
      });
    }
  }

  return {
    reply: (parsed.reply ?? '').trim() || 'I processed your request.',
    suggestedActions,
    suggestedTitle: parsed.conversationTitle?.trim().slice(0, 60),
  };
}

export async function extractTaskDraftFromInstruction(params: {
  instruction: string;
  nowIso: string;
}): Promise<{
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  deadline: string | null;
  reminderAt: string | null;
}> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Current timestamp (ISO-8601): ${params.nowIso}\nUser instruction: "${params.instruction}"\nExtract a clean task with realistic deadline/reminder ISO-8601 timestamps if a time or date was mentioned.`,
    config: {
      systemInstruction:
        'Extract structured task fields from natural language. Resolve relative dates like "tomorrow at 10 AM" relative to the provided current timestamp. Return empty strings for deadline/reminderAt if no date/time is specified.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
          deadline: { type: Type.STRING },
          reminderAt: { type: Type.STRING },
        },
        required: ['title', 'description', 'category', 'priority'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  const parsed = JSON.parse(rawText) as {
    title?: string;
    description?: string;
    category?: string;
    priority?: string;
    deadline?: string;
    reminderAt?: string;
  };

  return {
    title: (parsed.title ?? params.instruction).trim().slice(0, 140),
    description: (parsed.description ?? '').trim().slice(0, 500),
    category: (parsed.category ?? 'Personal').trim().slice(0, 40) || 'Personal',
    priority: normalizePriority(parsed.priority),
    deadline: safeIsoOrNull(parsed.deadline),
    reminderAt: safeIsoOrNull(parsed.reminderAt),
  };
}

export async function generateDailySummaryFromData(params: {
  user: UserProfile;
  tasks: TaskItem[];
  reminders: ReminderItem[];
  metrics: ProductivityMetrics;
  nowIso: string;
}): Promise<DailySummaryResponse> {
  const ai = getAiClient();
  const { user, tasks, reminders, metrics, nowIso } = params;
  const todayStr = nowIso.slice(0, 10);

  const completedToday = tasks.filter(
    (t) => t.status === 'completed' && t.completedAt?.startsWith(todayStr),
  );
  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const upcomingReminders = reminders.filter((r) => !r.completed);

  const factsPayload = {
    userName: user.name,
    workCadence: user.workCadence,
    currentTimestamp: nowIso,
    metrics: {
      todayScore: metrics.todayScore,
      todayCompleted: metrics.todayCompleted,
      pendingTasksCount: metrics.pendingTasks,
      overdueTasksCount: metrics.overdueTasks,
      completionPercentage: metrics.completionPercentage,
      weeklyCompleted: metrics.weeklyCompleted,
      mostProductiveDay: metrics.mostProductiveDay,
    },
    completedTodayTitles: completedToday.map((t) => t.title),
    pendingTasks: pendingTasks.slice(0, 15).map((t) => ({
      title: t.title,
      priority: t.priority,
      category: t.category,
      deadline: t.deadline,
    })),
    upcomingReminders: upcomingReminders.slice(0, 10).map((r) => ({
      title: r.title,
      remindAt: r.remindAt,
    })),
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate a personalized daily summary strictly from this real user data JSON:\n${JSON.stringify(factsPayload, null, 2)}`,
    config: {
      systemInstruction:
        'You are AURA generating a factual, encouraging daily briefing strictly from the provided JSON data. Never invent tasks, reminders, or numbers not present in the JSON. If the user has 0 tasks yet, acknowledge the clean slate and recommend adding 1-3 concrete priorities.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          completedHighlight: { type: Type.STRING },
          remainingOverview: { type: Type.STRING },
          focusPriorities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          productivityObservation: { type: Type.STRING },
          tomorrowSuggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'headline',
          'completedHighlight',
          'remainingOverview',
          'focusPriorities',
          'productivityObservation',
          'tomorrowSuggestions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    headline?: string;
    completedHighlight?: string;
    remainingOverview?: string;
    focusPriorities?: string[];
    productivityObservation?: string;
    tomorrowSuggestions?: string[];
  };

  return {
    generatedAt: nowIso,
    headline: parsed.headline?.trim() || `Daily briefing for ${user.name}`,
    completedHighlight:
      parsed.completedHighlight?.trim() ||
      `${metrics.todayCompleted} task(s) completed today.`,
    remainingOverview:
      parsed.remainingOverview?.trim() ||
      `${metrics.pendingTasks} pending task(s) and ${metrics.upcomingRemindersCount} upcoming reminder(s).`,
    focusPriorities: (parsed.focusPriorities ?? []).slice(0, 4),
    productivityObservation:
      parsed.productivityObservation?.trim() ||
      `Current daily productivity score is ${metrics.todayScore}%.`,
    tomorrowSuggestions: (parsed.tomorrowSuggestions ?? []).slice(0, 4),
    metricsSnapshot: {
      todayCompleted: metrics.todayCompleted,
      pendingTasks: metrics.pendingTasks,
      overdueTasks: metrics.overdueTasks,
      upcomingRemindersCount: metrics.upcomingRemindersCount,
      todayScore: metrics.todayScore,
    },
  };
}
