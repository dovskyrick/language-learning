/**
 * Robot voice: eSpeak NG (rule-based, offline, free). Says any word or syllable
 * the same way every time, so no cutting is needed.
 * Install once: sudo apt install espeak-ng   (second robot: sudo apt install mbrola mbrola-gr2)
 */
import { spawnSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { decode } from './audio-io.js';

// A lone vowel letter is read as its name ("ο" → "omikron"); send the sound instead.
const VOWEL: Record<string, string> = {
  α: 'a', ά: "'a", ε: 'e', έ: "'e", η: 'i', ή: "'i", ι: 'i', ί: "'i", ϊ: 'i', ΐ: "'i",
  ο: 'o', ό: "'o", υ: 'i', ύ: "'i", ϋ: 'i', ΰ: "'i", ω: 'o', ώ: "'o",
};

export function robotInput(text: string): string {
  const t = text.trim().toLowerCase();
  return VOWEL[t] ? `[[${VOWEL[t]}]]` : text.trim();
}

export function checkEspeak(voice: string): void {
  const lang = voice === 'el' || voice.startsWith('mb-gr') ? 'el'
    : voice === 'fr' || voice.startsWith('mb-fr') ? 'fr'
    : voice.startsWith('mb-') ? voice.replace('mb-', '').slice(0, 2)
    : voice.slice(0, 2);
  const r = spawnSync('espeak-ng', [`--voices=${lang}`]);
  if (r.error || r.status !== 0) throw new Error('espeak-ng not found. Install it: sudo apt install espeak-ng');
  const out = r.stdout.toString();
  const ok = voice === 'el' ? out.includes('grk/el')
    : voice === 'fr' ? out.includes('fr/fr')
    : voice.startsWith('mb-') ? out.includes(voice.replace('mb-', 'mb/mb-'))
    : new RegExp(`(^|\\s)${voice}(\\s|$)`, 'm').test(out);
  if (!ok) {
    const pkg = voice.startsWith('mb-') ? `mbrola-${voice.replace('mb-', '')}` : 'espeak-ng';
    throw new Error(`eSpeak voice "${voice}" not installed. Install it: sudo apt install espeak-ng mbrola ${pkg}`);
  }
}

export interface RobotVoice { voice: string; speed: number; pitch: number }

/** Speak text with eSpeak NG and return mono 24 kHz PCM. */
export function robotSay(text: string, v: RobotVoice): Float32Array {
  const dir = mkdtempSync(join(tmpdir(), 'robot-'));
  try {
    const wav = join(dir, 'out.wav');
    const r = spawnSync('espeak-ng', ['-v', v.voice, '-s', String(v.speed), '-p', String(v.pitch), '-w', wav, robotInput(text)]);
    if (r.status !== 0) throw new Error(`espeak-ng failed for "${text}": ${r.stderr?.toString()}`);
    return decode(wav);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
