import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '8mb' }));

// Shared Gemini clients (module-scope, server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata / speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Simple bounded in-memory audio cache to make repeated vocabulary listens instant
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 120;

function normalizeText(value: string): string {
  return value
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

function evaluatePronunciation(target: string, spoken: string) {
  const normTarget = normalizeText(target);
  const normSpoken = normalizeText(spoken);
  const targetWords = normTarget.split(' ').filter(Boolean);
  const spokenWords = normSpoken.split(' ').filter(Boolean);

  if (targetWords.length === 0) {
    return { score: 0, wordResults: [], feedback: 'Nem érkezett célkifejezés.' };
  }

  const wordResults = targetWords.map((tw) => {
    let bestSim = 0;
    for (const sw of spokenWords) {
      const dist = levenshtein(tw, sw);
      const sim = Math.max(0, 1 - dist / Math.max(tw.length, sw.length, 1));
      if (sim > bestSim) bestSim = sim;
    }
    return {
      word: tw,
      matched: bestSim >= 0.72,
      similarity: Math.round(bestSim * 100),
    };
  });

  const avgWordScore =
    wordResults.reduce((acc, w) => acc + w.similarity, 0) / wordResults.length;
  const fullDist = levenshtein(normTarget, normSpoken);
  const fullSim =
    Math.max(0, 1 - fullDist / Math.max(normTarget.length, normSpoken.length, 1)) * 100;

  const score = Math.round(Math.min(100, Math.max(0, avgWordScore * 0.7 + fullSim * 0.3)));

  let feedback = 'Próbáld meg lassabban, tagoltan kiejteni a kifejezést!';
  if (score >= 90) {
    feedback = 'Kiváló, természetes kiejtés! Szinte anyanyelvi pontosság.';
  } else if (score >= 75) {
    feedback = 'Nagyon szép kiejtés! Apró hangsúlybeli finomítással tökéletes lesz.';
  } else if (score >= 55) {
    feedback = 'Jó irány! Hallgasd meg a lassított hangfájlt és figyeld a kiemelt szavakat.';
  }

  return { score, wordResults, feedback };
}

// 1. Admin Passcode Verification (server-side timing-safe check)
app.post('/api/admin/verify', (req, res) => {
  const { code } = req.body ?? {};
  if (typeof code !== 'string' || code.length === 0 || code.length > 64) {
    return res.status(400).json({ valid: false, error: 'Érvénytelen belépési kód formátum.' });
  }
  const expected = process.env.ADMIN_ACCESS_CODE || 'Orsi1984';
  const a = Buffer.from(code, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return res.json({ valid });
});

// 2. Studio-Quality Interactive Pronunciation Audio via Gemini 3.8 Flash Lite TTS
app.post('/api/tts', async (req, res) => {
  try {
    const { text, speed = 'normal', accent = 'british' } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length === 0 || text.length > 300) {
      return res.status(400).json({ error: 'Érvénytelen szöveg (1–300 karakter).' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'A szerver TTS kulcsa nincs beállítva, a böngésző beépített hangja használható.',
        fallbackAvailable: true,
      });
    }

    const cleanText = text.trim();
    const cacheKey = `${accent}:${speed}:${cleanText.toLowerCase()}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
    }

    const stylePrompt =
      speed === 'slow'
        ? `Clear, slow, articulate ${accent === 'british' ? 'British English' : 'American English'} language teacher pronouncing carefully for learners`
        : `Warm, crisp, natural ${accent === 'british' ? 'British English' : 'American English'} pronunciation coach`;

    const voiceName = accent === 'british' ? 'Charon' : 'Kore';

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      return res.status(502).json({
        error: 'Nem sikerült hangfájlt generálni a kifejezéshez.',
        fallbackAvailable: true,
      });
    }

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, base64Audio);

    return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
  } catch (err) {
    console.error('TTS error:', err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'TTS szolgáltatás hiba.',
      fallbackAvailable: true,
    });
  }
});

// 3. Audio Recording Pronunciation Checker (Gemini 3.5 Transcribe + Coaching)
app.post('/api/pronunciation-check', async (req, res) => {
  try {
    const { audioBase64, mimeType, targetPhrase } = req.body ?? {};
    if (
      typeof audioBase64 !== 'string' ||
      typeof targetPhrase !== 'string' ||
      !audioBase64.length ||
      !targetPhrase.trim().length ||
      targetPhrase.length > 200
    ) {
      return res.status(400).json({ error: 'Hiányzó hangfelvétel vagy célkifejezés.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'A hangfelismerő API kulcs nem érhető el.' });
    }

    const safeMime =
      typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType.split(';')[0]
        : 'audio/webm';

    const transcribeResp = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: audioBase64,
            },
          },
          {
            text: 'Transcribe the spoken English phrase verbatim. Return only the spoken words with no commentary.',
          },
        ],
      },
    });

    const transcript = (transcribeResp.text ?? '').trim();
    const evaluation = evaluatePronunciation(targetPhrase, transcript);

    let coachTip = evaluation.feedback;
    if (transcript.length > 0 && evaluation.score < 92) {
      try {
        const tipResp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Cél angol kifejezés: "${targetPhrase}". A tanuló ezt mondta: "${transcript}". Adj 1 rövid, bátorító magyar kiejtési tippet (max 20 szó), amely segít a hangzás javításában.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        if (tipResp.text && tipResp.text.trim().length > 0) {
          coachTip = tipResp.text.trim();
        }
      } catch {
        // Keep deterministic Hungarian feedback if coaching tip fails
      }
    }

    return res.json({
      transcript,
      score: evaluation.score,
      wordResults: evaluation.wordResults,
      feedback: coachTip,
    });
  } catch (err) {
    console.error('Pronunciation check error:', err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Kiejtés-ellenőrzési hiba.',
    });
  }
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NoelLingo server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
