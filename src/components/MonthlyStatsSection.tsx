import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ChevronLeft, ChevronRight, Target, Calendar, TrendingUp } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META } from '../data/festiveData';
import { ChapterId } from '../types';

export const MonthlyStatsSection: React.FC = () => {
  const {
    dailyStats,
    vocabulary,
    masteredIds,
    monthlyGoalXp,
    updateUserSettings,
  } = useAppData();

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [goalInput, setGoalInput] = useState(String(monthlyGoalXp));

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const monthTitle = new Intl.DateTimeFormat('hu-HU', {
    year: 'numeric',
    month: 'long',
  }).format(monthCursor);

  const chartData = useMemo(() => {
    const byDate = new Map(dailyStats.map((s) => [s.dateKey, s]));
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const key = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
      const stat = byDate.get(key);
      const pronAvg =
        stat && stat.pronunciationChecks > 0
          ? Math.round(stat.pronunciationScoreSum / stat.pronunciationChecks)
          : 0;
      return {
        day: `${dayNum}.`,
        dateKey: key,
        xp: stat?.xp ?? 0,
        words: stat?.wordsPracticed ?? 0,
        quizzes: stat?.quizzesCompleted ?? 0,
        pronunciation: pronAvg,
      };
    });
  }, [dailyStats, daysInMonth, monthPrefix]);

  const monthTotals = useMemo(() => {
    const xp = chartData.reduce((s, d) => s + d.xp, 0);
    const words = chartData.reduce((s, d) => s + d.words, 0);
    const quizzes = chartData.reduce((s, d) => s + d.quizzes, 0);
    const activeDays = chartData.filter((d) => d.xp > 0).length;
    const pronDays = chartData.filter((d) => d.pronunciation > 0);
    const avgPron =
      pronDays.length > 0
        ? Math.round(pronDays.reduce((s, d) => s + d.pronunciation, 0) / pronDays.length)
        : 0;
    return { xp, words, quizzes, activeDays, avgPron };
  }, [chartData]);

  const goalPct = Math.min(100, Math.round((monthTotals.xp / Math.max(100, monthlyGoalXp)) * 100));

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalInput);
    if (!Number.isFinite(num) || num < 100 || num > 50000) return;
    await updateUserSettings({ monthlyGoalXp: num });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Havi fejlődési statisztika
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Kövesd nyomon napi XP pontjaidat, gyakorolt szavaidat és kiejtési pontosságodat havi bontásban.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-1 self-start">
          <button
            type="button"
            onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
            aria-label="Előző hónap"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-sm font-semibold capitalize text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {monthTitle}
          </span>
          <button
            type="button"
            onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
            aria-label="Következő hónap"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Monthly KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Havi XP összesen</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-400">
            {monthTotals.xp.toLocaleString('hu-HU')} XP
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Aktív napok</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {monthTotals.activeDays} / {daysInMonth}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gyakorolt kifejezések</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {monthTotals.words}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Havi átlagos kiejtés</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {monthTotals.avgPron > 0 ? `${monthTotals.avgPron}%` : '—'}
          </div>
        </div>
      </div>

      {/* Monthly Goal Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Target className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Havi XP célkitűzés ({goalPct}%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {monthTotals.xp.toLocaleString('hu-HU')} / {monthlyGoalXp.toLocaleString('hu-HU')} XP teljesítve ebben a hónapban
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
            <input
              type="number"
              min={100}
              max={50000}
              step={100}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              aria-label="Havi XP cél"
              className="w-28 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 text-xs font-semibold whitespace-nowrap"
            >
              Cél mentése
            </button>
          </form>
        </div>

        <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Napi XP fejlődés
            </h2>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#166534" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#166534" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} interval={4} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.3)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="xp"
                  name="XP pont"
                  stroke="#166534"
                  strokeWidth={2}
                  fill="url(#xpGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-4 h-4 text-rose-700 dark:text-rose-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Gyakorolt szavak és kiejtés (%)
            </h2>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} interval={4} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.3)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="words" name="Gyakorolt szavak" fill="#9F1239" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Chapter Mastery Breakdown */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Fejezetek szerinti elsajátítás
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(['hungarian', 'english', 'portuguese', 'daily'] as ChapterId[]).map((ch) => {
            const items = vocabulary.filter((v) => v.chapter === ch);
            const learned = items.filter((v) => masteredIds.includes(v.id)).length;
            const pct = items.length > 0 ? Math.round((learned / items.length) * 100) : 0;
            return (
              <div key={ch} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {CHAPTER_META[ch].shortTitle}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {learned}/{items.length} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
