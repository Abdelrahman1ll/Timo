import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Env } from '../../../config/env';

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly cacheDir = join(tmpdir(), 'timo-tts');

  constructor(private readonly config: ConfigService<Env, true>) {
    mkdirSync(this.cacheDir, { recursive: true });
  }

  async speechReference(text: string, language: 'ar' | 'en'): Promise<{ url: string; key: string } | null> {
    const clean = text.trim();
    if (!clean) return null;
    const apiKey = this.config.get('GOOGLE_TTS_API_KEY', { infer: true });
    if (!apiKey) {
      this.logger.warn('GOOGLE_TTS_API_KEY is not configured; notification fallback speech text will be used');
      return null;
    }
    const voice = language === 'ar'
      ? this.config.get('TTS_VOICE_AR', { infer: true })
      : this.config.get('TTS_VOICE_EN', { infer: true });
    const key = createHash('sha256').update(`${language}:${clean}`).digest('hex').slice(0, 32);
    const file = join(this.cacheDir, `${key}.mp3`);
    if (!existsSync(file)) {
      try {
        const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            input: { text: clean },
            voice: { languageCode: language === 'ar' ? 'ar-XA' : 'en-US', name: voice, ssmlGender: language === 'ar' ? 'FEMALE' : 'FEMALE' },
            audioConfig: { audioEncoding: 'MP3' },
          }),
        });
        if (!response.ok) throw new Error(`Google TTS returned ${response.status}`);
        const payload = await response.json() as { audioContent?: string };
        if (!payload.audioContent) throw new Error('Google TTS returned no audio');
        writeFileSync(file, Buffer.from(payload.audioContent, 'base64'));
      } catch (error) {
        this.logger.warn(`Generating TTS failed: ${(error as Error).message}`);
        return null;
      }
    }
    return { key, url: `/notifications/speech/${key}` };
  }

  read(key: string): Buffer | null {
    if (!/^[a-f0-9]{32}$/.test(key)) return null;
    const file = join(this.cacheDir, `${key}.mp3`);
    return existsSync(file) ? readFileSync(file) : null;
  }
}
