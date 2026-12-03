import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  Mic,
  Square,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Loader2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META } from '../data/festiveData';
import { ChapterId, PronunciationEvaluation, VocabularyItem } from '../types';
import { playPronunciationAudio, scoreSpokenLocally } from '../utils/audio';
import { FestiveImage } from './FestiveImage';

interface PronunciationStudioProps {
  selectedWordId: string | null;
  onSelectWord: (wordId: string) => void;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export const PronunciationStudio: React.FC<PronunciationStudioProps> = ({
  selectedWordId,
  onSelectWord,
}) => {
  const { vocabulary, recordPronunciationResult } = useAppData();
  const [chapterFilter, setChapterFilter] = useState<'all' | ChapterId>('all');
  const [accent, setAccent] = useState<'british' | 'american'>('british');
  const [playingMode, setPlayingMode] = useState<'normal' | 'slow' | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<PronunciationEvaluation | null>(null);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioNote, setAudioNote] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);

  const filteredList =
    chapterFilter === 'all'
      ? vocabulary
      : vocabulary.filter((item) => item.chapter === chapterFilter);

  const activeWord: VocabularyItem =
    filteredList.find((w) => w.id === selectedWordId) || filteredList[0] || vocabulary[0];

  const activeIdx = filteredList.findIndex((w) => w.id === activeWord.id);

  useEffect(() => {
    setResult(null);
    setEarnedXp(null);
    setMicError(null);
  }, [activeWord?.id]);

  const handleListen = async (speed: 'normal' | 'slow') => {
    if (!activeWord) return;
    setPlayingMode(speed);
    setAudioNote(null);
    const resp = await playPronunciationAudio(activeWord.english, { speed, accent });
    if (resp.error) {
      setAudioNote(resp.error);
    }
    setPlayingMode(null);
  };

  const handleListenExample = async () => {
    if (!activeWord) return;
    setPlayingMode('normal');
    await playPronunciationAudio(activeWord.exampleEn, { speed: 'normal', accent });
    setPlayingMode(null);
  };

  const finishEvaluation = async (evalData: PronunciationEvaluation) => {
    setResult(evalData);
    if (evalData.transcript.trim().length > 0) {
      const xp = await recordPronunciationResult(activeWord.id, evalData.score);
      setEarnedXp(xp);
    }
  };

  const startRecordingCheck = async () => {
    setMicError(null);
    setResult(null);
    setEarnedXp(null);

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    // Strategy 1: Real-time Web Speech Recognition when supported (instant & zero-latency)
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = accent === 'british' ? 'en-GB' : 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        recognitionRef.current = rec;

        let gotResult = false;
        rec.onresult = async (event) => {
          gotResult = true;
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          setIsRecording(false);
          const evaluated = scoreSpokenLocally(activeWord.english, transcript);
          await finishEvaluation(evaluated);
        };
        rec.onerror = (ev) => {
          setIsRecording(false);
          if (ev.error === 'not-allowed') {
            setMicError('A mikrofon használata nincs engedélyezve a böngészőben.');
          } else if (ev.error === 'no-speech') {
            setMicError('Nem hallottunk beszédet. Kérlek, mondd ki hangosan a kifejezést!');
          } else {
            // Fall back to server MediaRecorder transcription
            startMediaRecorderFallback();
          }
        };
        rec.onend = () => {
          setIsRecording(false);
          if (!gotResult && !micError) {
            // Ended without transcript
          }
        };
        setIsRecording(true);
        rec.start();
        return;
      } catch {
        // Fallback to MediaRecorder
      }
    }

    // Strategy 2: Universal MediaRecorder + Server Gemini 3.5 Transcribe
    await startMediaRecorderFallback();
  };

  const startMediaRecorderFallback = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setMicError('A felvétel túl rövid volt. Tartsd bekapcsolva 2–3 másodpercig!');
          return;
        }
        setAnalyzing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const out = String(reader.result || '');
              resolve(out.includes(',') ? out.split(',')[1] : out);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const resp = await fetch('/api/pronunciation-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              targetPhrase: activeWord.english,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            setMicError(data.error || 'Nem sikerült kiértékelni a hangfelvételt.');
          } else {
            await finishEvaluation(data);
          }
        } catch {
          setMicError('Hálózati hiba a hangfelvétel feldolgozásakor.');
        } finally {
          setAnalyzing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError('Nem sikerült elérni a mikrofont. Engedélyezd a böngésző beállításaiban!');
    }
  };

  const stopRecordingCheck = () => {
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const goRelative = (delta: number) => {
    if (!filteredList.length) return;
    const nextIdx = (activeIdx + delta + filteredList.length) % filteredList.length;
    onSelectWord(filteredList[nextIdx].id);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Kiejtés-ellenőrző stúdió
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
            Hallgasd meg a stúdióminőségű angol hangfájlokat normál vagy lassított tempóban, majd mondd ki mikrofonba és gyűjts pontokat.
          </p>
        </div>

        {/* Accent Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 self-start">
          <button
            type="button"
            onClick={() => setAccent('british')}
            className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              accent === 'british'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Brit angol (UK)
          </button>
          <button
            type="button"
            onClick={() => setAccent('american')}
            className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              accent === 'american'
                ? 'bg-white dark:bg-[#16242A] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Amerikai angol (US)
          </button>
        </div>
      </div>

      {/* Chapter Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['all', 'hungarian', 'english', 'portuguese', 'daily'] as const).map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChapterFilter(ch)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              chapterFilter === ch
                ? 'bg-emerald-800 text-white dark:bg-emerald-700'
                : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {ch === 'all' ? 'Összes fejezet' : CHAPTER_META[ch].shortTitle}
          </button>
        ))}
      </div>

      {/* Two-Zone Interactive Practice Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Interactive Practice Card */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] overflow-hidden flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-5 border-b border-slate-200 dark:border-slate-800">
            <div className="sm:col-span-2">
              <FestiveImage
                imageKey={activeWord.imageKey}
                alt={activeWord.hungarian}
                aspectClass="aspect-[16/10] sm:aspect-auto sm:h-full"
              />
            </div>
            <div className="sm:col-span-3 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{CHAPTER_META[activeWord.chapter].shortTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeWord.nativeTerm}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeIdx + 1} / {filteredList.length}
                  </span>
                </div>
                <h2 className="mt-2 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
                  {activeWord.english}
                </h2>
                <p className="mt-1 font-mono text-sm text-emerald-800 dark:text-emerald-400">
                  {activeWord.ipa}
                </p>
                <p className="mt-2 text-base font-medium text-slate-700 dark:text-slate-300">
                  {activeWord.hungarian}
                </p>
              </div>

              {/* Audio Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={playingMode !== null}
                  onClick={() => handleListen('normal')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {playingMode === 'normal' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  Meghallgatás
                </button>
                <button
                  type="button"
                  disabled={playingMode !== null}
                  onClick={() => handleListen('slow')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {playingMode === 'slow' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  Lassított (0.75×)
                </button>
              </div>
              {audioNote && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{audioNote}</p>
              )}
            </div>
          </div>

          {/* Example Sentence Strip */}
          <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                “{activeWord.exampleEn}”
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {activeWord.exampleHu}
              </p>
            </div>
            <button
              type="button"
              onClick={handleListenExample}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              Példamondat lejátszása
            </button>
          </div>

          {/* Microphone Evaluation Zone */}
          <div className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Mondd ki angolul!
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Kattints a mikrofonra, és ejtsd ki tisztán a fenti angol kifejezést.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={startRecordingCheck}
                    className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-800 hover:bg-rose-900 dark:bg-rose-700 dark:hover:bg-rose-600 text-white px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Elemzés...
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        Kiejtés indítása
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecordingCheck}
                    className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    Felvétel leállítása
                  </button>
                )}
              </div>
            </div>

            {micError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-800 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}

            {result && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Felismert beszéd
                    </div>
                    <p className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                      “{result.transcript || '—'}”
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Pontosság</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-400">
                      {result.score}%
                      {earnedXp !== null && (
                        <span className="ml-2 text-xs font-sans font-semibold text-amber-700 dark:text-amber-400">
                          +{earnedXp} XP
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Word-by-word match breakdown (dual-coded icon + text, no hue-only) */}
                {result.wordResults.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {result.wordResults.map((wr, i) => (
                      <div key={`${wr.word}-${i}`} className="inline-flex items-center gap-1.5 text-sm">
                        {wr.matched ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                        )}
                        <span
                          className={
                            wr.matched
                              ? 'font-medium text-slate-900 dark:text-slate-100'
                              : 'font-medium underline decoration-amber-600 decoration-wavy text-amber-900 dark:text-amber-300'
                          }
                        >
                          {wr.word}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {wr.similarity}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-300">{result.feedback}</p>

                <button
                  type="button"
                  onClick={startRecordingCheck}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Újrapróbálás
                </button>
              </div>
            )}

            {/* Prev / Next Navigation */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => goRelative(-1)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
              >
                <ChevronLeft className="w-4 h-4" />
                Előző kifejezés
              </button>
              <button
                type="button"
                onClick={() => goRelative(1)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
              >
                Következő kifejezés
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Queue List */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-4 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 px-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            Gyakorlási lista ({filteredList.length})
          </h3>
          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[520px] overflow-y-auto pr-1">
            {filteredList.map((item) => {
              const isCurrent = item.id === activeWord.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectWord(item.id)}
                  className={`w-full text-left px-3 py-3 transition-colors rounded-xl my-0.5 ${
                    isCurrent
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="text-sm font-semibold truncate">{item.english}</div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {item.hungarian} · {CHAPTER_META[item.chapter].shortTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
