import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  List,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAura } from '../../context/AuraContext';
import type { TaskItem, TaskPriority } from '../../types/aura';

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function TasksView() {
  const { tasks, refreshWorkspace, pushToast } = useAura();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'priority' | 'title'>('newest');

  // Natural language AI task extraction
  const [nlInput, setNlInput] = useState('');
  const [extracting, setExtracting] = useState(false);

  // Task Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Personal');
  const [formPriority, setFormPriority] = useState<TaskPriority>('medium');
  const [formDeadline, setFormDeadline] = useState('');
  const [formReminder, setFormReminder] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['Personal', 'Work', 'Study', 'Health']);
    for (const t of tasks) set.add(t.category);
    return Array.from(set);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const pWeight: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return list.slice().sort((a, b) => {
      if (sortBy === 'priority') return pWeight[a.priority] - pWeight[b.priority];
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'deadline') {
        if (a.deadline && b.deadline) {
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        }
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return 0;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tasks, search, statusFilter, priorityFilter, categoryFilter, sortBy]);

  const openCreateModal = (prefill?: Partial<{
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    deadline: string | null;
    reminderAt: string | null;
  }>) => {
    setEditingTask(null);
    setFormTitle(prefill?.title ?? '');
    setFormDescription(prefill?.description ?? '');
    setFormCategory(prefill?.category ?? 'Personal');
    setFormPriority(prefill?.priority ?? 'medium');
    setFormDeadline(toDatetimeLocalValue(prefill?.deadline ?? null));
    setFormReminder(toDatetimeLocalValue(prefill?.reminderAt ?? null));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormCategory(task.category);
    setFormPriority(task.priority);
    setFormDeadline(toDatetimeLocalValue(task.deadline));
    setFormReminder(toDatetimeLocalValue(task.reminderAt));
    setFormError(null);
    setModalOpen(true);
  };

  const handleNaturalLanguageAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlInput.trim();
    if (!text || extracting) return;
    setExtracting(true);
    try {
      const res = await api.extractTask(text);
      setNlInput('');
      openCreateModal(res.draft);
    } catch (err) {
      pushToast({
        title: 'Could not parse instruction',
        description: err instanceof Error ? err.message : 'Try adding the task manually.',
        tone: 'error',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Please enter a task title.');
      return;
    }

    setSavingTask(true);
    setFormError(null);
    try {
      const payload = {
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory.trim() || 'Personal',
        priority: formPriority,
        deadline: formDeadline ? new Date(formDeadline).toISOString() : null,
        reminderAt: formReminder ? new Date(formReminder).toISOString() : null,
      };
      if (editingTask) {
        await api.updateTask(editingTask.id, payload);
        pushToast({ title: 'Task updated', tone: 'success' });
      } else {
        await api.createTask(payload);
        pushToast({ title: 'Task added', tone: 'success' });
      }
      setModalOpen(false);
      await refreshWorkspace();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleStatus = async (task: TaskItem) => {
    try {
      await api.updateTask(task.id, {
        status: task.status === 'completed' ? 'pending' : 'completed',
      });
      await refreshWorkspace();
    } catch (err) {
      pushToast({
        title: 'Failed to update task',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleDeleteTask = async (task: TaskItem) => {
    try {
      await api.deleteTask(task.id);
      await refreshWorkspace();
      pushToast({ title: `Deleted "${task.title}"`, tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Failed to delete task',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  // Calendar grid builder
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateKey: string | null; dayNum: number | null; dayTasks: TaskItem[] }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateKey: null, dayNum: null, dayTasks: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayTasks = filteredTasks.filter((t) => {
        if (!t.deadline) return false;
        const dl = new Date(t.deadline);
        if (Number.isNaN(dl.getTime())) return false;
        const dlKey = `${dl.getFullYear()}-${String(dl.getMonth() + 1).padStart(2, '0')}-${String(
          dl.getDate(),
        ).padStart(2, '0')}`;
        return dlKey === dateKey;
      });
      cells.push({ dateKey, dayNum: d, dayTasks });
    }
    return cells;
  }, [calendarMonth, filteredTasks]);

  const selectedDayTasks = useMemo(() => {
    if (!selectedDayKey) return [];
    return filteredTasks.filter((t) => {
      if (!t.deadline) return false;
      const dl = new Date(t.deadline);
      const dlKey = `${dl.getFullYear()}-${String(dl.getMonth() + 1).padStart(2, '0')}-${String(
        dl.getDate(),
      ).padStart(2, '0')}`;
      return dlKey === selectedDayKey;
    });
  }, [selectedDayKey, filteredTasks]);

  return (
    <div className="space-y-6">
      {/* Top Action Bar & Natural Language Extractor */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold">Smart task manager</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add tasks manually or describe them naturally for AURA to structure and schedule.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0B111D]">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  viewMode === 'calendar'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New task
            </button>
          </div>
        </div>

        <form onSubmit={handleNaturalLanguageAdd} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-500" />
            <input
              type="text"
              value={nlInput}
              onChange={(e) => setNlInput(e.target.value)}
              placeholder='Try: "Remind me to complete my internship project tomorrow at 10 AM"'
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20 dark:border-slate-700 dark:bg-[#0B111D] dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={!nlInput.trim() || extracting}
            className="rounded-xl border border-violet-600/30 bg-violet-600/10 px-4 py-2.5 text-xs font-medium text-violet-700 transition hover:bg-violet-600/20 disabled:opacity-50 dark:text-violet-300 whitespace-nowrap shrink-0"
          >
            {extracting ? 'Parsing...' : 'Draft with AI'}
          </button>
        </form>
      </div>

      {/* Search, Filters, and Sort Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title, notes, or category"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'completed')}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
        >
          <option value="all">All priorities</option>
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort tasks"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as 'newest' | 'deadline' | 'priority' | 'title')
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
        >
          <option value="newest">Sort: Newest</option>
          <option value="deadline">Sort: Deadline</option>
          <option value="priority">Sort: Priority</option>
          <option value="title">Sort: Title</option>
        </select>
      </div>

      {/* List View or Calendar View */}
      {viewMode === 'list' ? (
        <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          {filteredTasks.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No tasks match the current view
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a new task or adjust your search and filters.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700"
              >
                Create task
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((task) => {
                const isOverdue =
                  task.status === 'pending' &&
                  task.deadline &&
                  new Date(task.deadline).getTime() < Date.now();
                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(task)}
                        aria-label={`Toggle completion for ${task.title}`}
                        className="mt-0.5 text-slate-400 transition hover:text-violet-600 dark:hover:text-violet-400"
                      >
                        {task.status === 'completed' ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            task.status === 'completed'
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description ? (
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {task.description}
                          </p>
                        ) : null}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              task.priority === 'high'
                                ? 'font-medium text-rose-600 dark:text-rose-400'
                                : task.priority === 'medium'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : ''
                            }
                          >
                            {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                          </span>
                          {task.deadline ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono tabular-nums ${
                                  isOverdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''
                                }`}
                              >
                                {isOverdue ? 'Overdue · ' : 'Due '}
                                {new Date(task.deadline).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        aria-label={`Edit ${task.title}`}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task)}
                        aria-label={`Delete ${task.title}`}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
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
      ) : (
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between pb-4">
              <h2 className="font-display text-base font-semibold">
                {calendarMonth.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                    )
                  }
                  className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                    )
                  }
                  className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 pb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/40 dark:bg-[#0B111D]/40" />;
                }
                const selected = selectedDayKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDayKey(cell.dateKey)}
                    className={`flex h-20 flex-col items-start justify-between rounded-xl border p-2 text-left transition ${
                      selected
                        ? 'border-violet-600 bg-violet-600/10 dark:border-violet-500 dark:bg-violet-500/15'
                        : 'border-slate-100 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800/80 dark:bg-[#0B111D] dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="font-mono text-xs font-medium tabular-nums">
                      {cell.dayNum}
                    </span>
                    {cell.dayTasks.length > 0 ? (
                      <span className="w-full truncate font-mono text-[11px] text-violet-600 dark:text-violet-400 tabular-nums">
                        {cell.dayTasks.length} due
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="font-display text-sm font-semibold border-b border-slate-100 pb-3 dark:border-slate-800">
              {selectedDayKey ? `Tasks on ${selectedDayKey}` : 'Select a calendar day'}
            </h3>
            {!selectedDayKey ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Click any date on the calendar to inspect tasks with deadlines on that day.
              </p>
            ) : selectedDayTasks.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No tasks scheduled for {selectedDayKey}.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openCreateModal({ deadline: `${selectedDayKey}T10:00:00` })
                  }
                  className="mt-3 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-700"
                >
                  Add task for this day
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayTasks.map((t) => (
                  <li key={t.id} className="flex items-start justify-between gap-2 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(t)}
                      className="mt-0.5 text-slate-400 hover:text-violet-600"
                    >
                      {t.status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{t.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t.category} · {t.priority}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Create / Edit Task Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold">
                {editingTask ? 'Edit task' : 'Create new task'}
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

            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Task title
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Complete quarterly report"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Optional details or checklist notes"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    list="aura-task-categories"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                  />
                  <datalist id="aura-task-categories">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Priority
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Deadline (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                  />
                </div>
                {!editingTask ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Also set reminder (optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={formReminder}
                      onChange={(e) => setFormReminder(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-violet-600 dark:border-slate-700 dark:bg-[#0B111D]"
                    />
                  </div>
                ) : null}
              </div>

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
                  disabled={savingTask}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  {savingTask ? 'Saving...' : editingTask ? 'Save changes' : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
