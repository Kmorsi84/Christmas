import { PronunciationEvaluation } from '../types';

const audioBlobCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;

export async function playPronunciationAudio(
  text: string,
  options: { speed?: 'normal' | 'slow'; accent?: 'british' | 'american' } = {}
): Promise<{ engine: 'studio' | 'browser'; error?: string }> {
  const speed = options.speed ?? 'normal';
  const accent = options.accent ?? 'british';
  const cacheKey = `${accent}:${speed}:${text.trim().toLowerCase()}`;

  // Stop any currently playing audio
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  // 1. Check client-side cache first
  const cachedUrl = audioBlobCache.get(cacheKey);
  if (cachedUrl) {
    const audio = new Audio(cachedUrl);
    activeAudio = audio;
    await audio.play();
    return { engine: 'studio' };
  }

  // 2. Try server-side Gemini 3.8 Flash Lite TTS for authentic studio WAV audio
  try {
    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speed, accent }),
    });

    if (resp.ok) {
      const data = await resp.json();
      if (data?.audioBase64) {
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
        const objectUrl = URL.createObjectURL(blob);
        audioBlobCache.set(cacheKey, objectUrl);

        const audio = new Audio(objectUrl);
        activeAudio = audio;
        await audio.play();
        return { engine: 'studio' };
      }
    }
  } catch {
    // Fall through to browser Web Speech synthesis
  }

  // 3. Browser SpeechSynthesis fallback
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return new Promise((resolve) => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = accent === 'british' ? 'en-GB' : 'en-US';
      utter.rate = speed === 'slow' ? 0.72 : 0.96;
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) =>
        v.lang.toLowerCase().startsWith(accent === 'british' ? 'en-gb' : 'en-us')
      );
      if (preferred) utter.voice = preferred;
      utter.onend = () => resolve({ engine: 'browser' });
      utter.onerror = () => resolve({ engine: 'browser', error: 'A böngésző hang lejátszása megszakadt.' });
      window.speechSynthesis.speak(utter);
    });
  }

  return { engine: 'browser', error: 'A hanglejátszás nem támogatott ezen az eszközön.' };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function scoreSpokenLocally(targetPhrase: string, transcript: string): PronunciationEvaluation {
  const normTarget = normalize(targetPhrase);
  const normSpoken = normalize(transcript);
  const targetWords = normTarget.split(' ').filter(Boolean);
  const spokenWords = normSpoken.split(' ').filter(Boolean);

  if (!targetWords.length) {
    return { transcript, score: 0, wordResults: [], feedback: 'Nem található célkifejezés.' };
  }

  const wordResults = targetWords.map((tw) => {
    let best = 0;
    for (const sw of spokenWords) {
      const dist = levenshtein(tw, sw);
      const sim = Math.max(0, 1 - dist / Math.max(tw.length, sw.length, 1));
      if (sim > best) best = sim;
    }
    return {
      word: tw,
      matched: best >= 0.72,
      similarity: Math.round(best * 100),
    };
  });

  const avgWord = wordResults.reduce((s, w) => s + w.similarity, 0) / wordResults.length;
  const fullDist = levenshtein(normTarget, normSpoken);
  const fullSim = Math.max(0, 1 - fullDist / Math.max(normTarget.length, normSpoken.length, 1)) * 100;
  const score = Math.round(Math.min(100, Math.max(0, avgWord * 0.7 + fullSim * 0.3)));

  let feedback = 'Próbáld meg lassabban, tagoltan elmondani a kifejezést!';
  if (score >= 90) feedback = 'Kiváló kiejtés! Tiszta, természetes angol hangsúly.';
  else if (score >= 75) feedback = 'Szép eredmény! A kiemelt szavaknál hallgasd meg a lassított mintát.';
  else if (score >= 55) feedback = 'Jó kezdet! Hallgasd meg még egyszer, és ejtsd ki szótagolva.';

  return { transcript, score, wordResults, feedback };
}
