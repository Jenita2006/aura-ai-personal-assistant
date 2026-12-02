import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAura } from '../../context/AuraContext';

export function ProductivityView() {
  const {
    metrics,
    dailySummary,
    summaryLoading,
    summaryError,
    refreshDailySummary,
    setActiveNav,
  } = useAura();

  const [trendRange, setTrendRange] = useState<'weekly' | 'monthly'>('weekly');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const trendPoints = useMemo(() => {
    if (!metrics) return [];
    return trendRange === 'weekly' ? metrics.weeklyTrend : metrics.monthlyTrend;
  }, [metrics, trendRange]);

  const maxTrendVal = useMemo(() => {
    let max = 1;
    for (const p of trendPoints) {
      if (p.completed > max) max = p.completed;
      if (p.created > max) max = p.created;
    }
    return max;
  }, [trendPoints]);

  const maxWeekdayVal = useMemo(() => {
    if (!metrics) return 1;
    let max = 1;
    for (const d of metrics.weekdayDistribution) {
      if (d.completed > max) max = d.completed;
    }
    return max;
  }, [metrics]);

  if (!metrics) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Real-Data KPI Overview */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily score</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-violet-600 dark:text-violet-400 tabular-nums">
            {metrics.todayScore}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed today</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {metrics.todayCompleted}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weekly completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {metrics.weeklyCompleted}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {metrics.monthlyCompleted}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completion rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {metrics.completionPercentage}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best day</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {metrics.mostProductiveDay ?? '—'}
          </p>
        </div>
      </section>

      {/* Productivity Trend Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold">
              Productivity trends
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Completed vs. created tasks calculated directly from your task history
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0B111D]">
            <button
              type="button"
              onClick={() => {
                setTrendRange('weekly');
                setHoveredIdx(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                trendRange === 'weekly'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => {
                setTrendRange('monthly');
                setHoveredIdx(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                trendRange === 'monthly'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-violet-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Last 30 days
            </button>
          </div>
        </div>

        {metrics.totalTasks === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No task activity recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add and complete tasks to visualize your daily and weekly productivity trends.
            </p>
            <button
              type="button"
              onClick={() => setActiveNav('tasks')}
              className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700"
            >
              Go to My Tasks
            </button>
          </div>
        ) : (
          <div className="mt-5">
            {/* Hover Readout */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-600 dark:bg-violet-500" />
                  Completed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" />
                  Created
                </span>
              </div>
              <div className="font-mono tabular-nums">
                {hoveredIdx !== null && trendPoints[hoveredIdx]
                  ? `${trendPoints[hoveredIdx].date} · ${trendPoints[hoveredIdx].completed} completed · ${trendPoints[hoveredIdx].created} created`
                  : `Pending work: ${metrics.pendingTasks} tasks`}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(trendPoints.length * 36, 420)} 190`}
                className="h-52 w-full min-w-[420px]"
                role="img"
                aria-label="Productivity trend bar chart"
              >
                {/* Horizontal baseline */}
                <line
                  x1="0"
                  y1="152"
                  x2={trendPoints.length * 36}
                  y2="152"
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="1"
                />
                {trendPoints.map((point, idx) => {
                  const slotW = 36;
                  const xBase = idx * slotW + 6;
                  const completedH = Math.round((point.completed / maxTrendVal) * 124);
                  const createdH = Math.round((point.created / maxTrendVal) * 124);
                  const showLabel =
                    trendRange === 'weekly' || idx % 5 === 0 || idx === trendPoints.length - 1;
                  return (
                    <g
                      key={point.date}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={xBase}
                        y={152 - createdH}
                        width="10"
                        height={Math.max(createdH, point.created > 0 ? 4 : 0)}
                        rx="3"
                        className="fill-slate-300 dark:fill-slate-700"
                      />
                      <rect
                        x={xBase + 12}
                        y={152 - completedH}
                        width="10"
                        height={Math.max(completedH, point.completed > 0 ? 4 : 0)}
                        rx="3"
                        className="fill-violet-600 dark:fill-violet-500"
                      />
                      {showLabel ? (
                        <text
                          x={xBase + 11}
                          y="174"
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px] font-mono dark:fill-slate-400"
                        >
                          {point.label}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}
      </section>

      {/* Weekday Distribution + Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold">
            Most productive days
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tasks completed by day of the week
          </p>

          <div className="mt-5 space-y-3">
            {metrics.weekdayDistribution.map((item) => {
              const pct = Math.round((item.completed / maxWeekdayVal) * 100);
              return (
                <div key={item.weekday} className="flex items-center gap-3">
                  <span className="w-9 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {item.weekday}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-violet-600 transition-all duration-200 dark:bg-violet-500"
                      style={{ width: `${item.completed > 0 ? Math.max(pct, 6) : 0}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {item.completed}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold">
            Progress by category
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Completed vs. pending tasks across your categories
          </p>

          {metrics.categoryBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Categories will appear once you add tasks.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {metrics.categoryBreakdown.map((cat) => {
                const pct =
                  cat.total > 0 ? Math.round((cat.completed / cat.total) * 100) : 0;
                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cat.category}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {cat.completed}/{cat.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Full AI Daily Summary Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold">
              AI daily summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalized daily briefing generated strictly from your recorded tasks and reminders
            </p>
          </div>
          <button
            type="button"
            onClick={refreshDailySummary}
            disabled={summaryLoading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`}
            />
            {summaryLoading
              ? 'Generating...'
              : dailySummary
                ? 'Refresh briefing'
                : 'Generate daily briefing'}
          </button>
        </div>

        {summaryLoading ? (
          <div className="space-y-3 py-6">
            <div className="h-5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ) : summaryError ? (
          <div className="py-6">
            <p className="text-xs text-rose-600 dark:text-rose-400">{summaryError}</p>
          </div>
        ) : dailySummary ? (
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {dailySummary.headline}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {dailySummary.completedHighlight}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {dailySummary.remainingOverview}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Productivity observation
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {dailySummary.productivityObservation}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {dailySummary.focusPriorities.length > 0 ? (
                <div>
                  <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Top focus priorities
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {dailySummary.focusPriorities.map((item, i) => (
                      <li key={i}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {dailySummary.tomorrowSuggestions.length > 0 ? (
                <div>
                  <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Suggestions for tomorrow
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {dailySummary.tomorrowSuggestions.map((item, i) => (
                      <li key={i}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Click &ldquo;Generate daily briefing&rdquo; to review today&apos;s completed work, pending deadlines, and tailored recommendations for tomorrow.
          </p>
        )}
      </section>
    </div>
  );
}
