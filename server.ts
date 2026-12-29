import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

type SupportedLang = 'en' | 'de' | 'fr';

const PORT = Number(process.env.PORT) || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_PROD = process.env.NODE_ENV === 'production';
const SERVER_ASSETS_DIR = path.resolve(__dirname, 'server-assets');
const BUNDLE_FILENAME = 'Nine-Mens-Morris-Linux-Windows.zip';
const MAX_CACHE_WAV_BYTES = 2 * 1024 * 1024;
const MAX_RATE_BUCKETS = 2000;

// Dedicated module-scope audio client (v1beta required for Gemini TTS models).
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 15000,
      },
    })
  : null;

const LANG_CODES: Record<SupportedLang, string> = {
  en: 'en-GB',
  de: 'de-DE',
  fr: 'fr-FR',
};

const PRINCESS_STYLES: Record<SupportedLang, string> = {
  en: 'Speak sweetly, warmly, and tenderly like a lovely young fairy-tale princess (around 18 years old) with a soft, luminous, smiling light-soprano human voice, unhurried rhythm, gentle breathing, and organic warmth — never robotic or stiff. Voice any small interjections like well, uhm, ooh, hmm, or ahem naturally and softly',
  de: 'Sprich sanft, süß und warmherzig wie eine liebe junge Märchenprinzessin (etwa 18 Jahre alt), mit einer hellen, weichen, samtigen, lächelnden natürlichen Frauenstimme, ruhigem Rhythmus, leisem Atem und echtem Gefühl — niemals roboterhaft oder steif. Sprich kleine Fülllaute wie ähm, hmm, nun, ohh oder hm ganz natürlich und zart aus',
  fr: 'Parle doucement, avec tendresse, grâce et chaleur, comme une jeune princesse de conte de fées (environ 18 ans), avec une voix humaine lumineuse, veloutée et souriante, un rythme posé, une respiration légère et beaucoup de naturel — jamais robotique ni rigide. Prononce les petites hésitations comme euh, hmm, hum, eh bien ou oh tout naturellement',
};

const PRINCESS_SPEAKER = 'SnowWhite';
const PRINCESS_VOICE = 'Aoede';
const PRINCESS_FALLBACK_VOICE = 'Zephyr';

const MAX_CACHE_ENTRIES = 120;
const wavCache = new Map<string, Buffer>();
const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(model: string): boolean {
  return (modelCooldownUntil.get(model) ?? 0) > Date.now();
}

function markModelRateLimited(model: string, errMsg: string): void {
  const isDaily = /per day|daily|12h|requests per day/i.test(errMsg);
  const cooldownMs = isDaily ? 60 * 60 * 1000 : 60 * 1000;
  modelCooldownUntil.set(model, Date.now() + cooldownMs);
}

function isRateLimitError(err: unknown): boolean {
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 0;
  const msg = err instanceof Error ? err.message : String(err);
  return status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
}

/** Wraps raw 24 kHz 16-bit mono signed PCM chunks into a standard RIFF WAVE buffer. */
function pcm24kToWavBuffer(pcmData: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Audio format: PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

function ensureWavBuffer(rawData: Buffer, mimeType?: string): Buffer {
  if (rawData.length >= 12 && rawData.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawData;
  }
  const rateMatch = mimeType?.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  return pcm24kToWavBuffer(rawData, sampleRate);
}

function cacheSet(key: string, value: Buffer): void {
  if (value.length > MAX_CACHE_WAV_BYTES) {
    return;
  }
  if (wavCache.has(key)) {
    wavCache.delete(key);
  } else if (wavCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = wavCache.keys().next().value;
    if (oldest !== undefined) wavCache.delete(oldest);
  }
  wavCache.set(key, value);
}

function isSupportedLang(value: unknown): value is SupportedLang {
  return value === 'en' || value === 'de' || value === 'fr';
}

function stripControlChars(input: string): string {
  // Remove ASCII C0/DEL control characters except standard space.
  return input.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request): boolean => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(key) ?? [];
    const recent = existing.filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      buckets.set(key, recent);
      return false;
    }
    recent.push(now);
    if (buckets.size >= MAX_RATE_BUCKETS && !buckets.has(key)) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
    buckets.set(key, recent);
    return true;
  };
}

function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : '') || req.headers.host || '';
    if (!rawHost) return false;
    return parsedOrigin.host.toLowerCase() === rawHost.toLowerCase();
  } catch {
    return false;
  }
}

const allowVoiceRequest = createRateLimiter(20, 60_000);

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (intentionally omitting X-Frame-Options/CORP for iframe preview support).
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.head('/api/download-bundle', (_req, res) => {
    const bundlePath = path.resolve(SERVER_ASSETS_DIR, BUNDLE_FILENAME);
    if (!bundlePath.startsWith(SERVER_ASSETS_DIR + path.sep) || !fs.existsSync(bundlePath)) {
      res.status(404).end();
      return;
    }
    const stat = fs.statSync(bundlePath);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Bundle-Size', String(stat.size));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).end();
  });

  app.get('/api/download-bundle', (req, res) => {
    const bundlePath = path.resolve(SERVER_ASSETS_DIR, BUNDLE_FILENAME);
    if (!bundlePath.startsWith(SERVER_ASSETS_DIR + path.sep)) {
      res.status(403).json({ error: 'Invalid bundle path.' });
      return;
    }
    if (!fs.existsSync(bundlePath)) {
      res.status(404).json({ error: 'Desktop bundle is not currently available.' });
      return;
    }
    const stat = fs.statSync(bundlePath);
    const totalSize = stat.size;
    if (totalSize <= 0) {
      res.status(500).json({ error: 'Desktop bundle archive is empty.' });
      return;
    }

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Bundle-Size', String(totalSize));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Explicit chunked slice support (?start=0&end=2097151) so reverse proxies never truncate large downloads
    const rawStart = typeof req.query.start === 'string' ? req.query.start : undefined;
    const rawEnd = typeof req.query.end === 'string' ? req.query.end : undefined;
    if (rawStart !== undefined && rawEnd !== undefined) {
      const start = Number.parseInt(rawStart, 10);
      const end = Number.parseInt(rawEnd, 10);
      const MAX_CHUNK_BYTES = 4 * 1024 * 1024;
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end < start ||
        end >= totalSize ||
        end - start + 1 > MAX_CHUNK_BYTES
      ) {
        res.status(416).json({ error: 'Invalid byte slice requested.' });
        return;
      }
      const chunkLen = end - start + 1;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(chunkLen));
      res.setHeader('X-Chunk-Start', String(start));
      res.setHeader('X-Chunk-End', String(end));
      res.status(200);
      const stream = fs.createReadStream(bundlePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Unable to read download chunk.' });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
      return;
    }

    // Standard HTTP Range support (RFC 7233)
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        res.status(416).end();
        return;
      }
      const start = Number.parseInt(match[1], 10);
      const end = match[2] ? Math.min(totalSize - 1, Number.parseInt(match[2], 10)) : totalSize - 1;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || start >= totalSize) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        res.status(416).end();
        return;
      }
      const chunkLen = end - start + 1;
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(chunkLen));
      res.status(206);
      const stream = fs.createReadStream(bundlePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Unable to read download range.' });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
      return;
    }

    // Full-file download
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${BUNDLE_FILENAME}"`);
    res.setHeader('Content-Length', String(totalSize));
    res.status(200);
    const stream = fs.createReadStream(bundlePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Unable to send download archive.' });
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });

  app.post('/api/princess-voice', async (req, res) => {
    if (!isAllowedOrigin(req)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }
    if (!allowVoiceRequest(req)) {
      res.status(429).json({ error: 'Voice synthesis rate limit reached.' });
      return;
    }

    const rawInput = typeof req.body?.text === 'string' ? req.body.text : '';
    const rawText = stripControlChars(rawInput);
    const rawLang = req.body?.lang;
    if (rawLang !== undefined && !isSupportedLang(rawLang)) {
      res.status(400).json({ error: 'Unsupported language.' });
      return;
    }
    const lang: SupportedLang = isSupportedLang(rawLang) ? rawLang : 'en';

    if (!rawText || rawText.length > 420) {
      res.status(400).json({ error: 'Invalid text length.' });
      return;
    }

    if (!audioAi) {
      res.status(503).json({ error: 'Voice synthesis service is unavailable.' });
      return;
    }

    const cacheKey = `princess-tts-v9:${lang}:${rawText}`;
    const cached = wavCache.get(cacheKey);
    if (cached) {
      cacheSet(cacheKey, cached);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(cached);
      return;
    }

    let wavBuffer: Buffer | null = null;
    let lastErr: unknown = null;
    let hitRateLimit = false;

    // 1) Primary: gemini-2.5-flash-preview-tts (Aoede) — sweet, natural young soprano with generous latency & quality
    const primaryModel = 'gemini-2.5-flash-preview-tts';
    if (!isModelCoolingDown(primaryModel)) {
      try {
        const promptSep = lang === 'fr' ? ' : ' : ': ';
        const res25 = await audioAi.models.generateContent({
          model: primaryModel,
          contents: [
            {
              parts: [{ text: `${PRINCESS_STYLES[lang]}${promptSep}${rawText}` }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: PRINCESS_VOICE },
              },
            },
          },
        });
        const inline = res25.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (inline?.data) {
          wavBuffer = ensureWavBuffer(Buffer.from(inline.data, 'base64'), inline.mimeType);
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (isRateLimitError(err)) {
          hitRateLimit = true;
          markModelRateLimited(primaryModel, msg);
        }
        console.warn(`[princess-voice] ${primaryModel} unavailable:`, msg.slice(0, 180));
      }
    } else {
      hitRateLimit = true;
    }

    // 2) Secondary: gemini-3.8-flash-tts (Aoede) when not rate-limited
    const secondaryModel = 'gemini-3.8-flash-tts';
    if (!wavBuffer && !isModelCoolingDown(secondaryModel)) {
      try {
        const expressive = await audioAi.interactions.create({
          model: secondaryModel,
          input: [
            {
              type: 'text',
              text: `${PRINCESS_SPEAKER}: ${rawText}`,
              annotations: [
                {
                  type: 'speech_metadata',
                  speaker: PRINCESS_SPEAKER,
                  style: PRINCESS_STYLES[lang],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: {
              speakers: [
                {
                  speaker: PRINCESS_SPEAKER,
                  voice: PRINCESS_VOICE,
                },
              ],
            },
          },
          store: false,
        });
        const audioData = (expressive as { output_audio?: { data?: string; mime_type?: string } }).output_audio;
        if (audioData?.data) {
          wavBuffer = ensureWavBuffer(Buffer.from(audioData.data, 'base64'), audioData.mime_type);
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (isRateLimitError(err)) {
          hitRateLimit = true;
          markModelRateLimited(secondaryModel, msg);
        }
        console.warn(`[princess-voice] ${secondaryModel} unavailable:`, msg.slice(0, 180));
      }
    }

    // 3) Tertiary: gemini-3.8-flash-lite-tts (Zephyr) when not rate-limited
    const tertiaryModel = 'gemini-3.8-flash-lite-tts';
    if (!wavBuffer && !isModelCoolingDown(tertiaryModel)) {
      try {
        const fallback = await audioAi.interactions.create({
          model: tertiaryModel,
          input: [
            {
              type: 'text',
              text: rawText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: PRINCESS_STYLES[lang],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: LANG_CODES[lang],
                voice: PRINCESS_FALLBACK_VOICE,
              },
            ],
          },
          store: false,
        });
        const audioData = (fallback as { output_audio?: { data?: string; mime_type?: string } }).output_audio;
        if (audioData?.data) {
          wavBuffer = ensureWavBuffer(Buffer.from(audioData.data, 'base64'), audioData.mime_type);
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (isRateLimitError(err)) {
          hitRateLimit = true;
          markModelRateLimited(tertiaryModel, msg);
        }
        console.warn(`[princess-voice] ${tertiaryModel} unavailable:`, msg.slice(0, 180));
      }
    }

    if (!wavBuffer) {
      const status = hitRateLimit && !lastErr ? 429 : isRateLimitError(lastErr) || hitRateLimit ? 429 : 502;
      res.status(status).json({
        error: status === 429 ? 'Voice synthesis rate limit reached.' : 'Voice synthesis failed.',
      });
      return;
    }

    cacheSet(cacheKey, wavBuffer);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(200).send(wavBuffer);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny' }));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
