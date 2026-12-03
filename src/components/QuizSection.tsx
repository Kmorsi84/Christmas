import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Volume2,
  RotateCcw,
  ArrowRight,
  Trophy,
  Headphones,
  BookOpen,
  Globe2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META } from '../data/festiveData';
import { ChapterId, VocabularyItem } from '../types';
import { playPronunciationAudio } from '../utils/audio';
import { FestiveImage } from './FestiveImage';

interface QuizSectionProps {
  initialChapter: ChapterId | 'all';
}

type QuizMode = 'meaning' | 'listening' | 'cultural';

interface QuizQuestion {
  target: VocabularyItem;
  prompt: string;
  options: { id: string; label: string; isCorrect: boolean }[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const QuizSection: React.FC<QuizSectionProps> = ({ initialChapter }) => {
  const { vocabulary, recordQuizCompletion } = useAppData();
  const [chapter, setChapter] = useState<ChapterId | 'all'>(initialChapter);
  const [mode, setMode] = useState<QuizMode>('meaning');
  const [sessionId, setSessionId] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);

  const questions = useMemo<QuizQuestion[]>(() => {
    // Re-roll on sessionId, chapter, or mode change
    void sessionId;
    const pool = chapter === 'all' ? vocabulary : vocabulary.filter((v) => v.chapter === chapter);
    const selected = shuffle(pool).slice(0, Math.min(6, pool.length));

    return selected.map((target) => {
      const distractors = shuffle(vocabulary.filter((v) => v.id !== target.id)).slice(0, 3);
      const allChoices = shuffle([target, ...distractors]);

      if (mode === 'listening') {
        return {
          target,
          prompt: 'Hallgasd meg a karácsonyi angol hangfájlt, és válaszd ki a helyes magyar jelentést!',
          options: allChoices.map((c) => ({
            id: c.id,
            label: `${c.hungarian}${c.nativeTerm ? ` (${c.nativeTerm})` : ''}`,
            isCorrect: c.id === target.id,
          })),
        };
      }

      if (mode === 'cultural') {
        return {
          target,
          prompt: target.culturalNote,
          options: allChoices.map((c) => ({
            id: c.id,
            label: `${c.english} — ${c.hungarian}`,
            isCorrect: c.id === target.id,
          })),
        };
      }

      return {
        target,
        prompt: `Mit jelent magyarul az alábbi ünnepi kifejezés: „${target.english}”?`,
        options: allChoices.map((c) => ({
          id: c.id,
          label: c.hungarian,
          isCorrect: c.id === target.id,
        })),
      };
    });
  }, [vocabulary, chapter, mode, sessionId]);

  const activeQuestion = questions[currentIndex];

  const resetQuiz = (nextChapter = chapter, nextMode = mode) => {
    setChapter(nextChapter);
    setMode(nextMode);
    setSessionId((s) => s + 1);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setCorrectCount(0);
    setStreak(0);
    setFinished(false);
    setEarnedXp(null);
  };

  const handleSelectOption = (optionId: string, isCorrect: boolean) => {
    if (selectedOptionId !== null) return;
    setSelectedOptionId(optionId);
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = async () => {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
      const resolvedChapter: ChapterId = chapter === 'all' ? 'daily' : chapter;
      const xp = await recordQuizCompletion(correctCount, questions.length, resolvedChapter);
      setEarnedXp(xp);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
          Karácsonyi kvízjátékok
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
          Teszteld tudásodat a magyar, angol és portugál ünnepi ételekről, szokásokról és kifejezésekről három játékmódban.
        </p>
      </div>

      {/* Chapter + Mode Selectors */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['all', 'hungarian', 'english', 'portuguese', 'daily'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => resetQuiz(ch, mode)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                chapter === ch
                  ? 'bg-emerald-800 text-white dark:bg-emerald-700'
                  : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {ch === 'all' ? 'Nagy Vegyes Kvíz' : CHAPTER_META[ch].shortTitle}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 self-start">
          <button
            type="button"
            onClick={() => resetQuiz(chapter, 'meaning')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              mode === 'meaning'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Szókincs
          </button>
          <button
            type="button"
            onClick={() => resetQuiz(chapter, 'listening')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              mode === 'listening'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            Hallás utáni
          </button>
          <button
            type="button"
            onClick={() => resetQuiz(chapter, 'cultural')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              mode === 'cultural'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            Kulturális
          </button>
        </div>
      </div>

      {/* Main Quiz Stage */}
      {finished ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-8 max-w-2xl mx-auto text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 flex items-center justify-center">
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Kvíz teljesítve!
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {correctCount >= Math.ceil(questions.length * 0.8)
                ? 'Lenyűgöző ünnepi szókincs és kulturális tudás!'
                : 'Szép gyakorlás! Próbáld meg még egyszer a tökéletes eredményért.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto pt-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Helyes válaszok</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {correctCount} / {questions.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Szerzett jutalom</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-400">
                +{earnedXp ?? 0} XP
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => resetQuiz(chapter, mode)}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-6 py-2.5 text-sm font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Új kör indítása
          </button>
        </div>
      ) : activeQuestion ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              {/* Progress Bar & Header Metadata */}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  {currentIndex + 1}. kérdés / {questions.length} ·{' '}
                  {CHAPTER_META[activeQuestion.target.chapter].shortTitle}
                </span>
                <span>
                  Helyes: {correctCount} · Sorozat: {streak}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all duration-200"
                  style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
                />
              </div>

              <h2 className="mt-6 text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {activeQuestion.prompt}
              </h2>

              {mode === 'listening' && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      playPronunciationAudio(activeQuestion.target.english, { speed: 'normal' })
                    }
                    className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white px-5 py-2.5 text-sm font-semibold transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                    Hangfájl lejátszása
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      playPronunciationAudio(activeQuestion.target.english, { speed: 'slow' })
                    }
                    className="min-h-[46px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-4 py-2.5 text-sm font-medium transition-colors"
                  >
                    Lassított lejátszás
                  </button>
                </div>
              )}

              {/* Answer Options */}
              <div className="mt-6 space-y-3">
                {activeQuestion.options.map((opt) => {
                  const isChosen = selectedOptionId === opt.id;
                  const revealed = selectedOptionId !== null;
                  let btnStyle =
                    'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-emerald-700 dark:hover:border-emerald-500 text-slate-900 dark:text-slate-100';

                  if (revealed) {
                    if (opt.isCorrect) {
                      btnStyle =
                        'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100';
                    } else if (isChosen && !opt.isCorrect) {
                      btnStyle =
                        'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100';
                    } else {
                      btnStyle =
                        'border-slate-200 dark:border-slate-800 opacity-60 text-slate-500 dark:text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleSelectOption(opt.id, opt.isCorrect)}
                      className={`w-full min-h-[52px] text-left rounded-xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-3 transition-colors ${btnStyle}`}
                    >
                      <span>{opt.label}</span>
                      {revealed && opt.isCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      )}
                      {revealed && isChosen && !opt.isCorrect && (
                        <XCircle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedOptionId !== null && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeQuestion.target.english}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500">
                      {activeQuestion.target.ipa}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {activeQuestion.target.exampleEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {currentIndex + 1 >= questions.length ? 'Eredmény megtekintése' : 'Következő'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right Context Panel with Realistic Imagery */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] overflow-hidden flex flex-col">
            <FestiveImage
              imageKey={activeQuestion.target.imageKey}
              alt="Ünnepi kvíz illusztráció"
              aspectClass="aspect-[4/3]"
            />
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pontgyűjtő szabályok
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Minden helyes válasz +15 XP-t ér. Ha legalább 80%-os pontossággal zárod a kört, további +25 XP ünnepi bónuszt kapsz a ranglistán!
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  playPronunciationAudio(activeQuestion.target.english, { speed: 'normal' })
                }
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
              >
                <Volume2 className="w-4 h-4" />
                Kiejtés meghallgatása
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};
