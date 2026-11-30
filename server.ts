import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { createInitialCatalog } from './src/core/seedData';
import {
  applyStaffOverrideToCatalog,
  isHandoffExpired,
  sanitizeHandoffPayload,
} from './src/core/vaaniLogic';
import type {
  HandoffPayload,
  LanguageCode,
  OperationalCatalog,
  PilotMetricInput,
  StaffOverrideInput,
} from './src/core/types';

const PORT = Number(process.env.PORT ?? 3000);
const HANDOFF_TTL_MS = 30 * 60 * 1000; // 30 minutes
const STAFF_SESSION_TTL_MS = 60 * 60 * 1000; // 60 minutes

// Shared server-side Gemini client (never exposed to browser)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Live in-memory shared operational store (seeded with Demo Data; updated via Staff Updates)
let catalog: OperationalCatalog = createInitialCatalog();

interface StaffOverrideRecord {
  id: string;
  category: StaffOverrideInput['category'];
  targetId: string;
  summary: string;
  updatedAt: string;
}

const staffOverrideLog: StaffOverrideRecord[] = [];

interface StoredHandoff {
  token: string;
  payload: HandoffPayload;
  createdAt: string;
  expiresAt: string;
}

const handoffStore = new Map<string, StoredHandoff>();

interface StoredPilotMetric extends PilotMetricInput {
  id: string;
  createdAt: string;
}

const pilotMetrics: StoredPilotMetric[] = [];

// Prototype PIN protection state (server-verified only; env var overrides claimed hash)
let claimedPinSalt: Buffer | null = null;
let claimedPinHash: Buffer | null = null;

interface StaffSession {
  token: string;
  expiresAt: number;
}

const staffSessions = new Map<string, StaffSession>();

function getEnvPin(): string | null {
  const raw = process.env.STAFF_DEMO_PIN?.trim();
  return raw && raw.length >= 4 ? raw : null;
}

function isPinConfigured(): 'env' | 'claimed' | 'needs_setup' {
  if (getEnvPin()) return 'env';
  if (claimedPinHash && claimedPinSalt) return 'claimed';
  return 'needs_setup';
}

function hashPin(pin: string, salt: Buffer): Buffer {
  return crypto.scryptSync(pin, salt, 32);
}

function verifyStaffPin(candidatePin: string): boolean {
  const envPin = getEnvPin();
  if (envPin) {
    const a = Buffer.from(candidatePin);
    const b = Buffer.from(envPin);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  if (claimedPinHash && claimedPinSalt) {
    const candidateHash = hashPin(candidatePin, claimedPinSalt);
    if (candidateHash.length !== claimedPinHash.length) return false;
    return crypto.timingSafeEqual(candidateHash, claimedPinHash);
  }
  return false;
}

function issueStaffToken(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  staffSessions.set(token, {
    token,
    expiresAt: Date.now() + STAFF_SESSION_TTL_MS,
  });
  return token;
}

function isValidStaffAuthHeader(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  const session = staffSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    staffSessions.delete(token);
    return false;
  }
  return true;
}

const LANG_NAMES: Record<LanguageCode, string> = {
  en: 'English (simple Indian travel English)',
  hi: 'Hindi (Devanagari script, polite everyday spoken Hindi)',
  te: 'Telugu (Telugu script, polite everyday spoken Telugu)',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // 1. Live Operational Catalog (Demo Data + Staff Updates)
  app.get('/api/catalog', (_req, res) => {
    res.json({
      catalog,
      recentOverrides: staffOverrideLog.slice(0, 20),
    });
  });

  // 2. Staff Updates Prototype PIN Protection (Server-Checked)
  app.get('/api/staff/status', (_req, res) => {
    const mode = isPinConfigured();
    res.json({
      mode,
      pinConfigured: mode !== 'needs_setup',
      protectionLabel: 'Prototype Protection (Server-Checked Demo PIN)',
    });
  });

  app.post('/api/staff/setup', (req, res) => {
    if (isPinConfigured() !== 'needs_setup') {
      res.status(409).json({
        error: 'Staff prototype PIN is already configured. Please enter the configured PIN.',
      });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!/^\d{4,8}$/.test(pin)) {
      res.status(400).json({ error: 'Choose a numeric PIN between 4 and 8 digits.' });
      return;
    }
    claimedPinSalt = crypto.randomBytes(16);
    claimedPinHash = hashPin(pin, claimedPinSalt);
    const token = issueStaffToken();
    res.status(201).json({
      token,
      mode: 'claimed',
      expiresInSeconds: Math.floor(STAFF_SESSION_TTL_MS / 1000),
    });
  });

  app.post('/api/staff/verify', (req, res) => {
    const mode = isPinConfigured();
    if (mode === 'needs_setup') {
      res.status(400).json({
        error: 'No staff PIN is set yet. Set a one-time prototype PIN first.',
        needsSetup: true,
      });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!pin || !verifyStaffPin(pin)) {
      res.status(401).json({ error: 'Incorrect staff PIN. Access denied.' });
      return;
    }
    const token = issueStaffToken();
    res.json({
      token,
      mode,
      expiresInSeconds: Math.floor(STAFF_SESSION_TTL_MS / 1000),
    });
  });

  app.post('/api/staff/updates', (req, res) => {
    if (!isValidStaffAuthHeader(req.headers.authorization)) {
      res.status(401).json({ error: 'Staff authorization required.' });
      return;
    }

    const body = req.body as Partial<StaffOverrideInput>;
    const validCategories = ['transport', 'train', 'product', 'facility'];
    if (
      !body ||
      typeof body.category !== 'string' ||
      !validCategories.includes(body.category) ||
      typeof body.targetId !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(body.targetId) ||
      !body.changes ||
      typeof body.changes !== 'object'
    ) {
      res.status(400).json({ error: 'Invalid staff update payload.' });
      return;
    }

    const summary =
      typeof body.summary === 'string' && body.summary.trim()
        ? body.summary.trim().slice(0, 220)
        : `Updated ${body.category} ${body.targetId}`;

    const updatedAt = new Date().toISOString();
    catalog = applyStaffOverrideToCatalog(
      catalog,
      {
        category: body.category as StaffOverrideInput['category'],
        targetId: body.targetId,
        changes: body.changes,
        summary,
      },
      updatedAt
    );

    const record: StaffOverrideRecord = {
      id: `ovr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      category: body.category as StaffOverrideInput['category'],
      targetId: body.targetId,
      summary,
      updatedAt,
    };
    staffOverrideLog.unshift(record);
    if (staffOverrideLog.length > 50) staffOverrideLog.pop();

    res.json({
      ok: true,
      record,
      catalog,
      recentOverrides: staffOverrideLog.slice(0, 20),
    });
  });

  app.post('/api/staff/reset', (req, res) => {
    if (!isValidStaffAuthHeader(req.headers.authorization)) {
      res.status(401).json({ error: 'Staff authorization required.' });
      return;
    }
    catalog = createInitialCatalog();
    staffOverrideLog.length = 0;
    res.json({ ok: true, catalog, recentOverrides: [] });
  });

  // 3. Shared QR Handoff Storage (30-min expiry, unguessable token, no transcripts/audio/payments)
  app.post('/api/handoff', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid journey payload.' });
      return;
    }
    const cleanPayload = sanitizeHandoffPayload(req.body as Record<string, unknown>);
    if (!cleanPayload.destinationName) {
      res.status(400).json({ error: 'Destination is required to create a shared journey link.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + HANDOFF_TTL_MS).toISOString();

    const stored: StoredHandoff = {
      token,
      payload: {
        ...cleanPayload,
        token,
        createdAt,
        expiresAt,
      },
      createdAt,
      expiresAt,
    };
    handoffStore.set(token, stored);

    res.status(201).json({
      token,
      createdAt,
      expiresAt,
      payload: stored.payload,
    });
  });

  app.get('/api/handoff/:token', (req, res) => {
    const token = req.params.token;
    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(token)) {
      res.status(400).json({ error: 'Invalid journey token format.' });
      return;
    }
    const stored = handoffStore.get(token);
    if (!stored) {
      res.status(404).json({
        notFound: true,
        error: 'Shared journey was deleted or does not exist.',
      });
      return;
    }
    if (isHandoffExpired(stored.expiresAt)) {
      res.status(410).json({
        expired: true,
        expiresAt: stored.expiresAt,
        error: 'This shared journey link expired after 30 minutes.',
      });
      return;
    }
    res.json({
      token: stored.token,
      createdAt: stored.createdAt,
      expiresAt: stored.expiresAt,
      payload: stored.payload,
    });
  });

  app.delete('/api/handoff/:token', (req, res) => {
    const token = req.params.token;
    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(token)) {
      res.status(400).json({ error: 'Invalid journey token format.' });
      return;
    }
    const existed = handoffStore.delete(token);
    res.json({ deleted: existed });
  });

  app.post('/api/handoff/:token/expire-now', (req, res) => {
    const token = req.params.token;
    const stored = handoffStore.get(token);
    if (!stored) {
      res.status(404).json({ error: 'Token not found.' });
      return;
    }
    stored.expiresAt = new Date(Date.now() - 1000).toISOString();
    stored.payload.expiresAt = stored.expiresAt;
    res.json({ expired: true, expiresAt: stored.expiresAt });
  });

  // 4. Anonymous Pilot Telemetry (No PII, No Transcripts, No Raw Audio)
  app.post('/api/telemetry', (req, res) => {
    const b = req.body as Partial<PilotMetricInput>;
    const validTasks = ['transport', 'train', 'conversation', 'supermarket', 'handoff'];
    const validLangs = ['en', 'hi', 'te'];
    if (
      !b ||
      !validTasks.includes(String(b.taskType)) ||
      !validLangs.includes(String(b.language))
    ) {
      res.status(400).json({ error: 'Invalid telemetry event.' });
      return;
    }
    const entry: StoredPilotMetric = {
      id: `pm-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      taskType: b.taskType as PilotMetricInput['taskType'],
      language: b.language as LanguageCode,
      completed: Boolean(b.completed),
      durationMs: Math.max(0, Math.min(3600000, Number(b.durationMs ?? 0) || 0)),
      corrections: Math.max(0, Math.min(100, Number(b.corrections ?? 0) || 0)),
      voiceFailures: Math.max(0, Math.min(100, Number(b.voiceFailures ?? 0) || 0)),
      staffHelpRequested: Boolean(b.staffHelpRequested),
      createdAt: new Date().toISOString(),
    };
    pilotMetrics.unshift(entry);
    if (pilotMetrics.length > 200) pilotMetrics.pop();
    res.status(201).json({ ok: true, id: entry.id });
  });

  app.get('/api/telemetry', (req, res) => {
    if (!isValidStaffAuthHeader(req.headers.authorization)) {
      res.status(401).json({ error: 'Staff authorization required.' });
      return;
    }
    const total = pilotMetrics.length;
    const completed = pilotMetrics.filter((m) => m.completed).length;
    const avgDurationMs =
      total > 0
        ? Math.round(pilotMetrics.reduce((acc, m) => acc + m.durationMs, 0) / total)
        : 0;
    const totalCorrections = pilotMetrics.reduce((acc, m) => acc + m.corrections, 0);
    const totalVoiceFailures = pilotMetrics.reduce((acc, m) => acc + m.voiceFailures, 0);
    const staffHelpRequests = pilotMetrics.filter((m) => m.staffHelpRequested).length;

    res.json({
      summary: {
        totalTasks: total,
        completedTasks: completed,
        avgDurationMs,
        totalCorrections,
        totalVoiceFailures,
        staffHelpRequests,
      },
      recent: pilotMetrics.slice(0, 25),
    });
  });

  // Helper for transient 503 exponential backoff retries
  async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
        if (!isTransient || attempt === maxRetries) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  // 5. Gemini AI Proxy Routes (Server-Side Only, Never Exposes GEMINI_API_KEY)
  app.post('/api/ai/transcribe', async (req, res) => {
    const ai = getGeminiClient();
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && /^audio\/[a-zA-Z0-9.+-]+$/.test(req.body.mimeType)
        ? req.body.mimeType
        : 'audio/webm';
    const language: LanguageCode =
      req.body?.language === 'hi' || req.body?.language === 'te' ? req.body.language : 'en';

    if (!audioBase64 || audioBase64.length > 8_000_000) {
      res.status(400).json({ error: 'Invalid or missing audio sample.' });
      return;
    }
    if (!ai) {
      res.status(503).json({
        error: 'Gemini speech service is not configured on this server. Please type or use browser voice.',
      });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: `Transcribe this traveller speech accurately. Speaker may use English, Hindi, Telugu, or mixed speech (Hinglish/Tenglish) with regional Indian accents. Preferred display language hint: ${LANG_NAMES[language]}. Return only the spoken transcript without extra commentary.`,
              },
            ],
          },
        })
      );
      const transcript = (response.text ?? '').trim();
      res.json({ transcript });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed';
      res.status(502).json({ error: `Speech transcription failed: ${message}` });
    }
  });

  app.post('/api/ai/translate', async (req, res) => {
    const ai = getGeminiClient();
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
    const sourceLanguage: LanguageCode =
      req.body?.sourceLanguage === 'hi' || req.body?.sourceLanguage === 'te'
        ? req.body.sourceLanguage
        : 'en';
    const targetLanguage: LanguageCode =
      req.body?.targetLanguage === 'hi' || req.body?.targetLanguage === 'te'
        ? req.body.targetLanguage
        : 'en';
    const context = typeof req.body?.context === 'string' ? req.body.context.slice(0, 60) : 'auto_driver';
    const productContext =
      typeof req.body?.productContext === 'string' ? req.body.productContext.slice(0, 180) : '';

    if (!text) {
      res.status(400).json({ error: 'Text to translate is required.' });
      return;
    }
    if (!ai) {
      res.status(503).json({
        error: 'Gemini translation service is not configured on this server.',
      });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Translate the following spoken turn for a ${context.replace('_', ' ')} conversation.${
            productContext ? ` Product being discussed: ${productContext}.` : ''
          }
Source language: ${LANG_NAMES[sourceLanguage]}
Target language: ${LANG_NAMES[targetLanguage]}
Spoken text: "${text}"`,
          config: {
            systemInstruction:
              'You are Vaani Vantena, a polite real-time Indian travel interpreter. Produce a short, natural spoken translation in the exact target script. Never autonomously accept a fare or price offer—only translate faithfully. Also extract any rupee fare or price number mentioned as an integer (or 0 if none).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translatedText: {
                  type: Type.STRING,
                  description: 'Natural short translation in the requested target language and script.',
                },
                detectedAmountInr: {
                  type: Type.INTEGER,
                  description: 'Numeric rupee amount mentioned in the turn, or 0 if no price/fare was mentioned.',
                },
              },
              required: ['translatedText', 'detectedAmountInr'],
            },
          },
        })
      );
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        translatedText?: string;
        detectedAmountInr?: number;
      };
      res.json({
        translatedText: (parsed.translatedText ?? text).trim(),
        detectedAmountInr:
          typeof parsed.detectedAmountInr === 'number' && parsed.detectedAmountInr > 0
            ? parsed.detectedAmountInr
            : null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Translation failed';
      res.status(502).json({ error: `Translation service error: ${message}` });
    }
  });

  app.post('/api/ai/interpret', async (req, res) => {
    const ai = getGeminiClient();
    const utterance = typeof req.body?.utterance === 'string' ? req.body.utterance.trim().slice(0, 400) : '';
    const language: LanguageCode =
      req.body?.language === 'hi' || req.body?.language === 'te' ? req.body.language : 'en';

    if (!utterance) {
      res.status(400).json({ error: 'Utterance is required.' });
      return;
    }
    if (!ai) {
      res.status(503).json({ error: 'Gemini NLU service is not configured on this server.' });
      return;
    }

    const destinationList = catalog.destinations
      .map((d) => `${d.id}: ${d.name.en} (${d.aliases.join(', ')})`)
      .join('\n');

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Traveller said: "${utterance}"
Preferred reply language: ${LANG_NAMES[language]}
Known destinations:
${destinationList}`,
          config: {
            systemInstruction:
              'Extract destinationId (must be one of the known IDs or empty string if unclear/ambiguous), bags count (-1 if not mentioned), priority ("cost", "wait", "walk", or "" if not mentioned), whether it is ambiguous, and a short natural spoken reply (max 22 words) in the requested language. Never invent fares or destinations outside the provided list.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                destinationId: { type: Type.STRING },
                bags: { type: Type.INTEGER },
                priority: { type: Type.STRING },
                isAmbiguous: { type: Type.BOOLEAN },
                spokenReply: { type: Type.STRING },
              },
              required: ['destinationId', 'bags', 'priority', 'isAmbiguous', 'spokenReply'],
            },
          },
        })
      );
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Interpretation failed';
      res.status(502).json({ error: `AI interpretation error: ${message}` });
    }
  });

  app.post('/api/ai/tts', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 400) : '';
    const language: LanguageCode =
      req.body?.language === 'hi' || req.body?.language === 'te' ? req.body.language : 'en';

    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(200).json({
        audioBase64: null,
        useBrowserSpeech: true,
        reason: 'Server TTS key not configured; using browser speech synthesis.',
      });
      return;
    }

    const aiBeta = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const response = await withRetry(() =>
        aiBeta.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: `Speak clearly in ${LANG_NAMES[language]}: ${text}` }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        })
      );
      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? '';
      if (!base64Audio) {
        res.status(200).json({ audioBase64: null, useBrowserSpeech: true });
        return;
      }
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch {
      // Gracefully instruct client to use native browser SpeechSynthesis without breaking UI
      res.status(200).json({
        audioBase64: null,
        useBrowserSpeech: true,
      });
    }
  });

  // Frontend Vite Dev Middleware or Production Static Files
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vaani Vantena server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Vaani Vantena server:', err);
  process.exit(1);
});
