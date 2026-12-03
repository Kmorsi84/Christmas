import React, { useMemo, useState } from 'react';
import { Trophy, Flame, Mic, Lock } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META } from '../data/festiveData';

interface LeaderboardSectionProps {
  onOpenAuth: () => void;
}

type SortKey = 'xp' | 'streakDays' | 'avgPronunciation';

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({ onOpenAuth }) => {
  const { user, leaderboard } = useAppData();
  const [sortBy, setSortBy] = useState<SortKey>('xp');

  const sorted = useMemo(() => {
    return [...leaderboard].sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));
  }, [leaderboard, sortBy]);

  if (!user) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Karácsonyi Tanulói Ranglista
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Gyűjts XP pontokat kiejtés-ellenőrzéssel, szótárfejezetekkel és kvízekkel, és versenyezz valós időben a többi nyelvtanulóval! A ranglista eléréséhez lépj be Google fiókkal vagy e-mail címmel.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 min-h-[46px] inline-flex items-center justify-center rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-6 py-2.5 text-sm font-semibold transition-colors"
        >
          Bejelentkezés a ranglistához
        </button>
      </section>
    );
  }

  const topThree = sorted.slice(0, 3);
  const myRank = sorted.findIndex((p) => p.uid === user.uid) + 1;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Versenyképes ranglista
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            {myRank > 0
              ? `Jelenlegi helyezésed: #${myRank} a ${sorted.length} aktív tanuló közül.`
              : 'Valós idejű ünnepi pontverseny a közösség tagjai között.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 self-start">
          <button
            type="button"
            onClick={() => setSortBy('xp')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sortBy === 'xp'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Összes XP
          </button>
          <button
            type="button"
            onClick={() => setSortBy('streakDays')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sortBy === 'streakDays'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            Sorozat
          </button>
          <button
            type="button"
            onClick={() => setSortBy('avgPronunciation')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sortBy === 'avgPronunciation'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Kiejtés %
          </button>
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const rank = idx + 1;
            const isMe = entry.uid === user.uid;
            const rankLabel = rank === 1 ? '1. helyezett' : rank === 2 ? '2. helyezett' : '3. helyezett';

            return (
              <div
                key={entry.uid}
                className={`rounded-2xl border p-5 bg-white dark:bg-[#111C21] ${
                  rank === 1
                    ? 'border-amber-500/60 dark:border-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {rankLabel}
                  </span>
                  <span>{CHAPTER_META[entry.favoriteChapter]?.shortTitle || 'Magyar'}</span>
                </div>

                <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {entry.displayName} {isMe ? '(Te)' : ''}
                </h2>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">XP</div>
                    <div className="font-mono text-sm font-bold tabular-nums text-emerald-800 dark:text-emerald-400">
                      {entry.xp}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Sorozat</div>
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {entry.streakDays} n
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Kiejtés</div>
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {entry.avgPronunciation}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Tabular Ranking Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4 w-16">#</th>
                <th className="py-3.5 px-4">Tanuló</th>
                <th className="py-3.5 px-4 text-right">Összes XP</th>
                <th className="py-3.5 px-4 text-right hidden sm:table-cell">Szavak</th>
                <th className="py-3.5 px-4 text-right hidden md:table-cell">Kvízek</th>
                <th className="py-3.5 px-4 text-right">Kiejtés</th>
                <th className="py-3.5 px-4 text-right">Sorozat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {sorted.map((entry, idx) => {
                const isMe = entry.uid === user.uid;
                return (
                  <tr
                    key={entry.uid}
                    className={
                      isMe
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-900/40'
                    }
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}.
                    </td>
                    <td className="py-3.5 px-4 text-slate-900 dark:text-slate-100">
                      {entry.displayName}
                      {isMe && (
                        <span className="ml-2 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                          (Te)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-800 dark:text-emerald-400 font-semibold">
                      {entry.xp.toLocaleString('hu-HU')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 hidden sm:table-cell">
                      {entry.wordsMastered}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 hidden md:table-cell">
                      {entry.quizzesCompleted}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.avgPronunciation > 0 ? `${entry.avgPronunciation}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.streakDays} nap
                    </td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Még nem érkezett ranglistás adat. Teljesíts egy kvízt vagy kiejtésgyakorlatot!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
