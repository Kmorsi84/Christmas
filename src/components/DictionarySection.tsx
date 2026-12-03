import React, { useMemo, useState } from 'react';
import {
  Volume2,
  Mic,
  CheckCircle2,
  Circle,
  Search,
  BookOpen,
  Award,
  Flame,
  Loader2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META } from '../data/festiveData';
import { ChapterId, VocabKind, VocabularyItem } from '../types';
import { playPronunciationAudio } from '../utils/audio';
import { FestiveImage } from './FestiveImage';

interface DictionarySectionProps {
  onPracticePronunciation: (wordId: string) => void;
  onStartChapterQuiz: (chapter: ChapterId) => void;
}

export const DictionarySection: React.FC<DictionarySectionProps> = ({
  onPracticePronunciation,
  onStartChapterQuiz,
}) => {
  const {
    vocabulary,
    dailyPhrase,
    masteredIds,
    totalXp,
    streakDays,
    avgPronunciation,
    toggleMasteredWord,
  } = useAppData();

  const [activeChapter, setActiveChapter] = useState<'all' | ChapterId>('all');
  const [kindFilter, setKindFilter] = useState<'all' | VocabKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabulary.filter((item) => {
      if (activeChapter !== 'all' && item.chapter !== activeChapter) return false;
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.english.toLowerCase().includes(q) ||
        item.hungarian.toLowerCase().includes(q) ||
        item.nativeTerm.toLowerCase().includes(q) ||
        item.culturalNote.toLowerCase().includes(q)
      );
    });
  }, [vocabulary, activeChapter, kindFilter, searchQuery]);

  const handlePlay = async (item: VocabularyItem, speed: 'normal' | 'slow' = 'normal') => {
    setPlayingId(`${item.id}-${speed}`);
    await playPronunciationAudio(item.english, { speed, accent: 'british' });
    setPlayingId(null);
  };

  const kindLabel = (k: VocabKind) =>
    k === 'food' ? 'Ünnepi étel' : k === 'tradition' ? 'Szokás' : 'Kifejezés';

  const todayFormatted = new Intl.DateTimeFormat('hu-HU', {
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-10">
      {/* Daily Featured Festive English Phrase Hero (2-column items-stretch split) */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                <span>Napi ünnepi angol kifejezés</span>
                <span aria-hidden="true">·</span>
                <span>{todayFormatted}</span>
                <span aria-hidden="true">·</span>
                <span>{CHAPTER_META[dailyPhrase.chapter].shortTitle}</span>
              </div>

              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-slate-900 dark:text-slate-50">
                {dailyPhrase.english}
              </h1>

              <p className="mt-2 font-mono text-sm text-slate-500 dark:text-slate-400">
                {dailyPhrase.ipa}
              </p>

              <p className="mt-4 text-lg font-medium text-slate-800 dark:text-slate-200">
                {dailyPhrase.hungarian}
              </p>

              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200">
                  “{dailyPhrase.exampleEn}”
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {dailyPhrase.exampleHu}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPracticePronunciation(dailyPhrase.id)}
                className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                Kiejtés ellenőrzése
              </button>

              <button
                type="button"
                onClick={() => handlePlay(dailyPhrase, 'normal')}
                className="min-h-[46px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap"
              >
                {playingId === `${dailyPhrase.id}-normal` ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                Hang meghallgatása
              </button>

              <button
                type="button"
                onClick={() => handlePlay(dailyPhrase, 'slow')}
                className="min-h-[46px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 px-2 whitespace-nowrap"
              >
                Lassítva
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full">
            <FestiveImage
              imageKey="hero"
              alt="Gyertyafényes karácsonyi asztal"
              aspectClass="h-full w-full"
              className="lg:h-full"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 text-white">
              <p className="text-xs font-medium text-amber-200">Kulturális háttér</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-100">
                {dailyPhrase.culturalNote}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Learner KPI Strip Below Hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Összegyűjtött pont</span>
            <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {totalXp.toLocaleString('hu-HU')} XP
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Napi sorozat</span>
            <Flame className="w-4 h-4 text-rose-700 dark:text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {streakDays} nap
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Megtanult kifejezések</span>
            <BookOpen className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {masteredIds.length} / {vocabulary.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Átlagos kiejtés</span>
            <Mic className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {avgPronunciation > 0 ? `${avgPronunciation}%` : '—'}
          </div>
        </div>
      </section>

      {/* Cultural Chapter Overview Cards (Hungarian, English, Portuguese) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Karácsonyi szótárfejezetek
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Fedezd fel a magyar, angol és portugál karácsonyi ételeket és hagyományokat angol nyelven.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['hungarian', 'english', 'portuguese'] as ChapterId[]).map((chapterId) => {
            const meta = CHAPTER_META[chapterId];
            const itemsInChapter = vocabulary.filter((v) => v.chapter === chapterId);
            const learnedCount = itemsInChapter.filter((v) => masteredIds.includes(v.id)).length;
            const isSelected = activeChapter === chapterId;

            return (
              <article
                key={chapterId}
                className={`rounded-2xl border transition-colors overflow-hidden bg-white dark:bg-[#111C21] flex flex-col ${
                  isSelected
                    ? 'border-emerald-700 dark:border-emerald-500 ring-1 ring-emerald-700/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <FestiveImage imageKey={meta.coverKey} alt={meta.title} aspectClass="aspect-[16/10]" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {itemsInChapter.length} kifejezés · {learnedCount} megtanulva
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {meta.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {meta.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => setActiveChapter(isSelected ? 'all' : chapterId)}
                      className="flex-1 min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap px-3"
                    >
                      {isSelected ? 'Összes mutatása' : 'Fejezet megnyitása'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartChapterQuiz(chapterId)}
                      className="min-h-[42px] rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-semibold transition-colors whitespace-nowrap px-3.5"
                    >
                      Kvíz indítása
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Dictionary Filter & Search Bar */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(['all', 'hungarian', 'english', 'portuguese', 'daily'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setActiveChapter(ch)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activeChapter === ch
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {ch === 'all' ? 'Összes' : CHAPTER_META[ch].shortTitle}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
              {(['all', 'food', 'tradition', 'phrase'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setKindFilter(kind)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    kindFilter === kind
                      ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {kind === 'all' ? 'Mind' : kindLabel(kind)}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Keresés szó vagy szokás alapján..."
                className="w-full sm:w-64 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] pl-10 pr-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Vocabulary Grid */}
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-10 text-center">
            <p className="text-base font-medium text-slate-900 dark:text-slate-100">
              Nincs a szűrésnek megfelelő kifejezés.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveChapter('all');
                setKindFilter('all');
                setSearchQuery('');
              }}
              className="mt-3 text-sm font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
            >
              Szűrők visszaállítása
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const isMastered = masteredIds.includes(item.id);
              const isPlaying = playingId === `${item.id}-normal`;

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] overflow-hidden flex flex-col"
                >
                  <FestiveImage imageKey={item.imageKey} alt={item.hungarian} aspectClass="aspect-[16/9]" />

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span>{CHAPTER_META[item.chapter].shortTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span>{kindLabel(item.kind)}</span>
                          {item.nativeTerm && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.nativeTerm}</span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleMasteredWord(item.id)}
                          aria-label={isMastered ? 'Megtanult állapot levétele' : 'Megjelölés megtanultként'}
                          className="min-h-[36px] min-w-[36px] -mr-1 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          {isMastered ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                          )}
                        </button>
                      </div>

                      <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {item.english}
                      </h3>
                      <p className="mt-0.5 font-mono text-xs text-emerald-800 dark:text-emerald-400">
                        {item.ipa}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {item.hungarian}
                      </p>

                      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.culturalNote}
                      </p>

                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-0.5">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          “{item.exampleEn}”
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.exampleHu}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handlePlay(item, 'normal')}
                        className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap px-3"
                      >
                        {isPlaying ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        Hallgasd meg
                      </button>

                      <button
                        type="button"
                        onClick={() => onPracticePronunciation(item.id)}
                        className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-semibold transition-colors whitespace-nowrap px-3"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        Kiejtés
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
