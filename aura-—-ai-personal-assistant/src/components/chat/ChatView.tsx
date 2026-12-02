import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckSquare,
  Copy,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';
import type { MessageItem, SuggestedAction } from '../../types/aura';

const SUGGESTED_PROMPTS = [
  'Plan a realistic schedule for my pending tasks today.',
  'Remind me to review my project milestones tomorrow at 10 AM.',
  'Summarize what I should focus on first based on my deadlines.',
  'Give me 3 focused ways to improve my daily deep work routine.',
];

export function ChatView() {
  const {
    conversations,
    quickChatPrompt,
    setQuickChatPrompt,
    refreshWorkspace,
    pushToast,
  } = useAura();

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedActions, setSavedActions] = useState<Record<string, boolean>>({});
  const [savingActionKey, setSavingActionKey] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Select first conversation automatically if none selected
  useEffect(() => {
    if (!activeConvId && conversations.length > 0 && !quickChatPrompt) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId, quickChatPrompt]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setChatError(null);
    api
      .listMessages(activeConvId)
      .then((res) => {
        if (!cancelled) setMessages(res.messages);
      })
      .catch((err) => {
        if (!cancelled) {
          setChatError(err instanceof Error ? err.message : 'Failed to load messages.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessageText = async (text: string, targetConvId?: string | null) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setChatError(null);
    setSending(true);
    const optimisticUserMsg: MessageItem = {
      id: `temp-${Date.now()}`,
      conversationId: targetConvId ?? 'pending',
      userId: 'me',
      role: 'user',
      content: trimmed,
      suggestedActions: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await api.sendChat({
        conversationId: targetConvId ?? undefined,
        message: trimmed,
      });
      setActiveConvId(res.conversation.id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMsg.id),
        res.userMessage,
        res.assistantMessage,
      ]);
      await refreshWorkspace();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
      setChatError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  // Handle quick prompt sent from Dashboard
  useEffect(() => {
    if (quickChatPrompt) {
      const prompt = quickChatPrompt;
      setQuickChatPrompt(null);
      setActiveConvId(null);
      setMessages([]);
      void sendMessageText(prompt, null);
    }
  }, [quickChatPrompt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input;
    if (!text.trim()) return;
    setInput('');
    await sendMessageText(text, activeConvId);
  };

  const handleNewConversation = async () => {
    setChatError(null);
    try {
      const res = await api.createConversation('New Conversation');
      setActiveConvId(res.conversation.id);
      setMessages([]);
      await refreshWorkspace();
    } catch (err) {
      pushToast({
        title: 'Could not start conversation',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await api.deleteConversation(convId);
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
      }
      await refreshWorkspace();
      pushToast({ title: 'Conversation deleted', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not delete conversation',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleClearAll = async () => {
    try {
      await api.clearConversations();
      setActiveConvId(null);
      setMessages([]);
      setConfirmClearAll(false);
      await refreshWorkspace();
      pushToast({ title: 'Chat history cleared', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not clear history',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleCopy = async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      pushToast({ title: 'Clipboard access unavailable', tone: 'error' });
    }
  };

  const handleRegenerate = async (assistantMessageId: string) => {
    if (!activeConvId || regeneratingId || sending) return;
    setRegeneratingId(assistantMessageId);
    setChatError(null);
    try {
      const res = await api.regenerateChat({
        conversationId: activeConvId,
        assistantMessageId,
      });
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === assistantMessageId);
        if (idx === -1) return prev;
        return [...prev.slice(0, idx), res.assistantMessage];
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not regenerate response.');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleConfirmSuggestedAction = async (
    messageId: string,
    idx: number,
    action: SuggestedAction,
  ) => {
    const key = `${messageId}-${idx}`;
    setSavingActionKey(key);
    try {
      if (action.kind === 'task') {
        await api.createTask({
          title: action.title,
          description: action.description,
          category: action.category,
          priority: action.priority,
          deadline: action.deadline,
          reminderAt: action.reminderAt,
        });
        pushToast({
          title: 'Task saved',
          description: action.title,
          tone: 'success',
        });
      } else {
        await api.createReminder({
          title: action.title,
          notes: action.notes,
          remindAt: action.remindAt,
          notifyBrowser: true,
        });
        pushToast({
          title: 'Reminder scheduled',
          description: action.title,
          tone: 'success',
        });
      }
      setSavedActions((prev) => ({ ...prev, [key]: true }));
      await refreshWorkspace();
    } catch (err) {
      pushToast({
        title: 'Could not save item',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSavingActionKey(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Conversations List Panel */}
      <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-4 lg:h-[calc(100vh-11rem)] dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold">Conversations</h2>
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            New chat
          </button>
        </div>

        <div className="mt-3 flex-1 space-y-1 overflow-y-auto max-h-48 lg:max-h-none">
          {conversations.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No saved conversations yet. Start by sending a message.
            </p>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition ${
                    active
                      ? 'bg-violet-600/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-xs font-medium">{conv.title}</p>
                    {conv.lastMessagePreview ? (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {conv.lastMessagePreview}
                      </p>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    aria-label={`Delete ${conv.title}`}
                    className="rounded-lg p-1 text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {conversations.length > 0 ? (
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Clear chat history
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ) : null}
      </aside>

      {/* Active Chat Thread */}
      <section className="flex flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-8 lg:h-[calc(100vh-11rem)] dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex-1 overflow-y-auto p-5 space-y-5 min-h-[380px]">
          {loadingMessages ? (
            <div className="space-y-4 py-4">
              <div className="h-12 w-2/3 rounded-2xl bg-slate-100 dark:bg-slate-800" />
              <div className="ml-auto h-10 w-1/2 rounded-2xl bg-slate-100 dark:bg-slate-800" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-600/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                <MessageSquare className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">
                Ask AURA anything
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Plan your schedule, summarize complex topics, draft messages, or create tasks and reminders directly from natural conversation.
              </p>
              <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessageText(prompt, activeConvId)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs text-slate-700 transition hover:border-violet-500/60 hover:bg-white dark:border-slate-800 dark:bg-[#0B111D] dark:text-slate-300 dark:hover:border-violet-500/60"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                      isUser
                        ? 'bg-violet-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-[#0B111D] dark:text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* Confirmation Cards for Extracted Tasks & Reminders */}
                  {!isUser && msg.suggestedActions.length > 0 ? (
                    <div className="mt-2.5 w-full max-w-[88%] space-y-2 sm:max-w-[80%]">
                      {msg.suggestedActions.map((action, idx) => {
                        const key = `${msg.id}-${idx}`;
                        const saved = Boolean(savedActions[key]);
                        const saving = savingActionKey === key;
                        return (
                          <div
                            key={key}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-[#131C2E]"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {action.kind === 'task' ? (
                                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                              ) : (
                                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {action.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {action.kind === 'task'
                                    ? `${action.category} · ${action.priority} priority${
                                        action.deadline
                                          ? ` · Due ${new Date(action.deadline).toLocaleString('en-US', {
                                              month: 'short',
                                              day: 'numeric',
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })}`
                                          : ''
                                      }`
                                    : `Remind at ${new Date(action.remindAt).toLocaleString('en-US', {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={saved || saving}
                              onClick={() =>
                                handleConfirmSuggestedAction(msg.id, idx, action)
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                                saved
                                  ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-60'
                              }`}
                            >
                              {saved ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Saved
                                </>
                              ) : saving ? (
                                'Saving...'
                              ) : action.kind === 'task' ? (
                                'Confirm & add task'
                              ) : (
                                'Confirm & set reminder'
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {/* Message Actions */}
                  {!isUser ? (
                    <div className="mt-1.5 flex items-center gap-3 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={regeneratingId === msg.id || sending}
                        onClick={() => handleRegenerate(msg.id)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 disabled:opacity-50 dark:hover:text-slate-200"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${
                            regeneratingId === msg.id ? 'animate-spin' : ''
                          }`}
                        />
                        Regenerate
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}

          {sending ? (
            <div className="flex items-start">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0B111D] dark:text-slate-400">
                AURA is thinking...
              </div>
            </div>
          ) : null}

          {chatError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {chatError}
            </div>
          ) : null}

          <div ref={messagesEndRef} />
        </div>

        {/* Message Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder="Message AURA... (Shift+Enter for new line)"
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-700 dark:bg-[#0B111D] dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white transition hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
