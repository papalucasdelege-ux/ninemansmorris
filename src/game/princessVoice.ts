import type { Language } from './types.ts';

const LANG_TAGS: Record<Language, string> = {
  en: 'en-GB',
  de: 'de-DE',
  fr: 'fr-FR',
};

/**
 * Turn compact board notation (e.g. "a7-d7", "e3×b5", "a1~g7") into smooth,
 * natural spoken phrases so Snow White never reads punctuation mechanically.
 */
function prepareTextForNaturalSpeech(text: string, lang: Language): string {
  const toWord = lang === 'de' ? 'nach' : lang === 'fr' ? 'vers' : 'to';
  const flyWord =
    lang === 'de' ? 'fliegt nach' : lang === 'fr' ? 's’envole vers' : 'flying to';
  const capWord =
    lang === 'de' ? ', und schlägt' : lang === 'fr' ? ', en prenant' : ', capturing';

  let spoken = text
    .replace(/\b([a-g][1-7])\s*~\s*([a-g][1-7])\b/gi, `$1 ${flyWord} $2`)
    .replace(/\b([a-g][1-7])\s*[-–—]\s*([a-g][1-7])\b/gi, `$1 ${toWord} $2`)
    .replace(/\b([a-g][1-7])\s*[×x]\s*([a-g][1-7])\b/gi, `$1${capWord} $2`)
    .replace(/\s*×\s*/g, `${capWord} `);

  // Shape elongated conversational fillers into smooth spoken interjections per language
  if (lang === 'en') {
    spoken = spoken
      .replace(/\beehm\b/gi, (m) => (m[0] === 'E' ? 'Uhm' : 'uhm'))
      .replace(/\boooh\b/gi, (m) => (m[0] === 'O' ? 'Ooh' : 'ooh'))
      .replace(/\bhem\b/gi, (m) => (m[0] === 'H' ? 'Ahem' : 'ahem'));
  } else if (lang === 'de') {
    spoken = spoken
      .replace(/\boooh\b/gi, (m) => (m[0] === 'O' ? 'Ohh' : 'ohh'))
      .replace(/\bhem\b/gi, (m) => (m[0] === 'H' ? 'Hm' : 'hm'))
      .replace(/\bhrm\b/gi, (m) => (m[0] === 'H' ? 'Hm' : 'hm'));
  } else {
    spoken = spoken
      .replace(/\bohhh\b/gi, (m) => (m[0] === 'O' ? 'Oh' : 'oh'))
      .replace(/\bhem\b/gi, (m) => (m[0] === 'H' ? 'Hum' : 'hum'));
  }

  return spoken.replace(/\s+/g, ' ').trim();
}

// Prioritize bright, younger-sounding female voices for the browser speech fallback.
const PREFERRED_YOUNG_FEMALE_NAMES: Record<Language, string[]> = {
  en: [
    'maisie',
    'libby',
    'ana',
    'mia',
    'ava',
    'aria',
    'zoe',
    'sonia',
    'emma',
    'clara',
    'chloe',
    'ellie',
    'samantha',
    'serena',
    'kate',
    'tessa',
    'allison',
    'victoria',
    'karen',
    'moira',
    'fiona',
    'google uk english female',
    'google us english',
    'female',
  ],
  de: [
    'amala',
    'elke',
    'klarissa',
    'katja',
    'anna',
    'vicki',
    'marlene',
    'louisa',
    'tabea',
    'petra',
    'hedda',
    'google deutsch',
    'female',
  ],
  fr: [
    'elise',
    'élise',
    'eloise',
    'éloïse',
    'amelie',
    'amélie',
    'aurelie',
    'aurélie',
    'denise',
    'coral',
    'julie',
    'celine',
    'céline',
    'audrey',
    'virginie',
    'google français',
    'female',
  ],
};

// Avoid male, older-sounding, harsh, or novelty voices in fallback mode.
const AVOID_VOICES = [
  'grandma',
  'grandpa',
  'elder',
  'albert',
  'eddy',
  'reed',
  'rocko',
  'ralph',
  'fred',
  'zarvox',
  'trinoids',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'jester',
  'organ',
  'superstar',
  'wobble',
  'whisper',
  'bad news',
  'good news',
  'bahh',
  'bells',
  'hazel',
  'hortense',
  'martha',
  'susan',
  'daniel',
  'david',
  'mark',
  'alex',
  'oliver',
  'george',
  'james',
  'ryan',
  'guy',
  'thomas',
  'nicolas',
  'henri',
  'markus',
  'stefan',
  'conrad',
  'male',
];

function scoreVoice(voice: SpeechSynthesisVoice, lang: Language): number {
  const targetPrefix = lang.toLowerCase();
  const vLang = voice.lang.toLowerCase();
  if (!vLang.startsWith(targetPrefix)) return -1000;

  let score = 20;
  if (lang === 'en' && vLang.startsWith('en-gb')) score += 14;
  if (lang === 'en' && vLang.startsWith('en-us')) score += 8;
  if (lang === 'fr' && vLang.startsWith('fr-fr')) score += 14;
  if (lang === 'de' && vLang.startsWith('de-de')) score += 14;

  const lowerName = voice.name.toLowerCase();
  const preferred = PREFERRED_YOUNG_FEMALE_NAMES[lang];
  for (let i = 0; i < preferred.length; i++) {
    if (lowerName.includes(preferred[i])) {
      score += 90 - Math.min(i * 2, 34);
      break;
    }
  }
  for (const avoid of AVOID_VOICES) {
    if (lowerName.includes(avoid)) {
      score -= 95;
      break;
    }
  }
  if (lowerName.includes('natural')) score += 26;
  if (lowerName.includes('neural')) score += 26;
  if (lowerName.includes('premium') || lowerName.includes('enhanced')) score += 20;
  if (voice.localService) score += 3;
  return score;
}

const MAX_CLIENT_AUDIO_CACHE = 40;

class PrincessVoiceManager {
  private voices: SpeechSynthesisVoice[] = [];
  private listenersAttached = false;
  private safetyTimer: number | null = null;
  private activeOnEnd: (() => void) | null = null;
  private activeAbort: AbortController | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioUrlCache = new Map<string, string>();
  private serverUnavailable = false;
  private serverCooldownUntil = 0;
  private playGen = 0;

  private getAudioEl(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.volume = 0.9;
      // Preserve natural warmth & breathing of the synthesized youthful voice (zero chipmunk distortion)
      const pitchEl = this.audioEl as HTMLAudioElement & {
        preservesPitch?: boolean;
        mozPreservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      pitchEl.preservesPitch = true;
      pitchEl.mozPreservesPitch = true;
      pitchEl.webkitPreservesPitch = true;
      this.audioEl.playbackRate = 1.0;
    }
    return this.audioEl;
  }

  private getSynth(): SpeechSynthesis | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const synth = window.speechSynthesis;
    if (!this.listenersAttached) {
      this.listenersAttached = true;
      const load = () => {
        try {
          this.voices = synth.getVoices();
        } catch {
          this.voices = [];
        }
      };
      load();
      synth.addEventListener?.('voiceschanged', load);
    }
    return synth;
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && (typeof Audio !== 'undefined' || this.getSynth() !== null);
  }

  private setCachedUrl(key: string, url: string): void {
    if (this.audioUrlCache.has(key)) {
      const old = this.audioUrlCache.get(key);
      if (old && old !== url) URL.revokeObjectURL(old);
      this.audioUrlCache.delete(key);
    } else if (this.audioUrlCache.size >= MAX_CLIENT_AUDIO_CACHE) {
      const oldestKey = this.audioUrlCache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldestUrl = this.audioUrlCache.get(oldestKey);
        if (oldestUrl) URL.revokeObjectURL(oldestUrl);
        this.audioUrlCache.delete(oldestKey);
      }
    }
    this.audioUrlCache.set(key, url);
  }

  private pickVoice(lang: Language): SpeechSynthesisVoice | null {
    const synth = this.getSynth();
    if (!synth) return null;
    if (this.voices.length === 0) {
      try {
        this.voices = synth.getVoices();
      } catch {
        return null;
      }
    }
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -999;
    for (const v of this.voices) {
      const s = scoreVoice(v, lang);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  }

  public stop(): void {
    this.playGen++;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    if (this.safetyTimer !== null) {
      window.clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.onplaying = null;
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore audio pause edge cases
      }
    }
    const synth = this.getSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // Ignore browser speech cancel edge cases
      }
    }
    if (this.activeOnEnd) {
      const cb = this.activeOnEnd;
      this.activeOnEnd = null;
      cb();
    }
  }

  private speakFallback(
    cleaned: string,
    lang: Language,
    gen: number,
    callbacks?: { onStart?: () => void; onEnd?: () => void }
  ): boolean {
    if (gen !== this.playGen) return false;
    const synth = this.getSynth();
    if (!synth) {
      callbacks?.onEnd?.();
      return false;
    }

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const chosenVoice = this.pickVoice(lang);
    utterance.lang = chosenVoice?.lang || LANG_TAGS[lang];
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }
    // Natural, graceful young woman cadence (avoid artificial high-pitch metallic shimmer)
    utterance.pitch = lang === 'en' ? 1.05 : 1.04;
    utterance.rate = lang === 'de' ? 1.02 : lang === 'fr' ? 1.04 : 1.03;
    utterance.volume = 0.92;

    let finished = false;
    const finish = () => {
      if (finished || gen !== this.playGen) return;
      finished = true;
      if (this.safetyTimer !== null) {
        window.clearTimeout(this.safetyTimer);
        this.safetyTimer = null;
      }
      if (this.activeOnEnd === finish) {
        this.activeOnEnd = null;
      }
      callbacks?.onEnd?.();
    };

    this.activeOnEnd = finish;
    utterance.onstart = () => {
      if (gen === this.playGen) callbacks?.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    const maxMs = Math.min(22000, Math.max(6000, cleaned.length * 145));
    this.safetyTimer = window.setTimeout(finish, maxMs);

    try {
      synth.speak(utterance);
      return true;
    } catch {
      finish();
      return false;
    }
  }

  private playAudioUrl(
    url: string,
    cleaned: string,
    lang: Language,
    gen: number,
    callbacks?: { onStart?: () => void; onEnd?: () => void }
  ): void {
    if (gen !== this.playGen) return;
    const audio = this.getAudioEl();
    if (!audio) {
      this.speakFallback(cleaned, lang, gen, callbacks);
      return;
    }

    let finished = false;
    const finish = () => {
      if (finished || gen !== this.playGen) return;
      finished = true;
      if (this.safetyTimer !== null) {
        window.clearTimeout(this.safetyTimer);
        this.safetyTimer = null;
      }
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      if (this.activeOnEnd === finish) {
        this.activeOnEnd = null;
      }
      callbacks?.onEnd?.();
    };

    this.activeOnEnd = finish;
    audio.onplaying = () => {
      if (gen === this.playGen) callbacks?.onStart?.();
    };
    audio.onended = finish;
    audio.onerror = () => {
      if (gen === this.playGen) {
        this.speakFallback(cleaned, lang, gen, callbacks);
      }
    };

    const maxMs = Math.min(24000, Math.max(6500, cleaned.length * 155));
    this.safetyTimer = window.setTimeout(finish, maxMs);

    audio.src = url;
    const pitchEl = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchEl.preservesPitch = true;
    pitchEl.mozPreservesPitch = true;
    pitchEl.webkitPreservesPitch = true;
    audio.playbackRate = 1.0;
    audio.play().catch(() => {
      if (gen === this.playGen) {
        this.speakFallback(cleaned, lang, gen, callbacks);
      }
    });
  }

  public speak(
    text: string,
    lang: Language,
    callbacks?: { onStart?: () => void; onEnd?: () => void }
  ): boolean {
    const cleaned = prepareTextForNaturalSpeech(text.trim(), lang);
    if (!cleaned || !this.isSupported()) return false;

    this.stop();
    const gen = this.playGen;
    const cacheKey = `v9:${lang}:${cleaned}`;

    const cachedUrl = this.audioUrlCache.get(cacheKey);
    if (cachedUrl) {
      this.playAudioUrl(cachedUrl, cleaned, lang, gen, callbacks);
      return true;
    }

    if (
      this.serverUnavailable ||
      Date.now() < this.serverCooldownUntil ||
      typeof fetch === 'undefined'
    ) {
      return this.speakFallback(cleaned, lang, gen, callbacks);
    }

    const controller = new AbortController();
    this.activeAbort = controller;

    fetch('/api/princess-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleaned, lang }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (gen !== this.playGen) return;
        if (!res.ok) {
          if (res.status === 404) {
            this.serverUnavailable = true;
          } else if (res.status === 429) {
            this.serverCooldownUntil = Date.now() + 60 * 1000;
          }
          this.speakFallback(cleaned, lang, gen, callbacks);
          return;
        }
        const blob = await res.blob();
        if (gen !== this.playGen) return;
        const url = URL.createObjectURL(blob);
        this.setCachedUrl(cacheKey, url);
        this.playAudioUrl(url, cleaned, lang, gen, callbacks);
      })
      .catch((err) => {
        if (gen !== this.playGen) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        this.speakFallback(cleaned, lang, gen, callbacks);
      })
      .finally(() => {
        if (this.activeAbort === controller) {
          this.activeAbort = null;
        }
      });

    return true;
  }
}

export const princessVoice = new PrincessVoiceManager();
