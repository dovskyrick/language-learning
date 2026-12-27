/**
 * Firestore-backed remote generation schema and validation.
 * The poller claims queued documents from `generationRequests`, validates
 * the request against the baked-in curriculum and local toolchain, then
 * runs the existing lesson renderer as a child process.
 */
import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import type { ModuleConfig } from '../curriculum/types.js';

export const GENERATION_REQUESTS_COLLECTION = 'generationRequests';

export type GenerationStatus = 'queued' | 'running' | 'done' | 'failed';

export interface GenerationRequest {
  language: string;
  module: string;
  lessons: string;
  upload: boolean;
  dryRun: boolean;
  preview: boolean;
  requester?: string;
}

export interface GenerationProgress {
  totalLessons: number;
  completedLessons: number;
  currentLesson: number | null;
  percent: number;
}

export interface ValidatedBatch {
  config: ModuleConfig;
  lessons: number[];
  robotVoice: string;
}

const SAFE_NAME = /^[a-z0-9][a-z0-9_-]*$/i;
const LESSON_SPEC = /^(all|\d+|\d+-\d+)$/;

export const ROBOT_VOICES: Record<string, string> = {
  greek: 'mb-gr2',
  french: 'mb-fr4',
  italian: 'mb-it3',
  spanish: 'mb-es1',
  finnish: 'fi',
  danish: 'da',
  portuguese: 'pt',
  dutch: 'nl',
  turkish: 'tr',
  polish: 'pl',
  vietnamese: 'vi',
  indonesian: 'id',
  swedish: 'sv',
  czech: 'cs',
  norwegian: 'nb',
  romanian: 'ro',
};

export function robotVoiceFor(language: string): string {
  return ROBOT_VOICES[language] ?? 'mb-gr2';
}

function boolField(raw: Record<string, unknown>, key: string, fallback = false): boolean {
  const value = raw[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') throw new Error(`${key} must be a boolean`);
  return value;
}

export function parseGenerationRequest(raw: Record<string, unknown>): GenerationRequest {
  const language = raw.language;
  const module = raw.module;
  if (typeof language !== 'string' || !SAFE_NAME.test(language)) {
    throw new Error('language must be a simple identifier such as "greek"');
  }
  if (typeof module !== 'string' || !SAFE_NAME.test(module)) {
    throw new Error('module must be a simple identifier such as "module1"');
  }

  const lessonsRaw = raw.lessons;
  const lessons = typeof lessonsRaw === 'number' ? String(lessonsRaw) : lessonsRaw;
  if (typeof lessons !== 'string' || !LESSON_SPEC.test(lessons.trim())) {
    throw new Error('lessons must be "all", a lesson number, or a range like "1-5"');
  }

  const upload = boolField(raw, 'upload');
  const dryRun = boolField(raw, 'dryRun');
  const preview = boolField(raw, 'preview');
  if (upload && (dryRun || preview)) {
    throw new Error('upload cannot be combined with dryRun or preview');
  }

  const requester = typeof raw.requester === 'string' && raw.requester.trim()
    ? raw.requester.trim().slice(0, 200)
    : undefined;

  return {
    language,
    module,
    lessons: lessons.trim(),
    upload,
    dryRun,
    preview,
    requester,
  };
}

export function parseLessonNumbers(spec: string, count: number): number[] {
  if (spec === 'all') return Array.from({ length: count }, (_, i) => i + 1);
  const match = spec.match(/^(\d+)(?:-(\d+))?$/);
  if (!match) throw new Error(`Lesson must be N, A-B or all (got "${spec}")`);
  const start = Number(match[1]);
  const end = Number(match[2] ?? match[1]);
  if (start < 1 || end > count || start > end) throw new Error(`Lessons go from 1 to ${count}`);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export function buildRenderArgs(req: GenerationRequest): string[] {
  const args = [`${req.language}/${req.module}`, req.lessons];
  if (req.dryRun) args.push('--dry-run');
  if (req.preview) args.push('--preview');
  if (req.upload) args.push('--upload');
  return args;
}

export function validateCurriculum(req: GenerationRequest, curriculumRoot = resolve('curriculum')): ValidatedBatch {
  const dir = join(resolve(curriculumRoot), req.language, req.module);
  if (!existsSync(dir)) {
    throw new Error(`Curriculum not found: ${req.language}/${req.module}. Adding a new language needs a fresh deploy.`);
  }
  const configPath = join(dir, 'module.json');
  const itemsPath = join(dir, 'items.json');
  if (!existsSync(configPath)) throw new Error(`Missing ${req.language}/${req.module}/module.json`);
  if (!existsSync(itemsPath)) throw new Error(`Missing ${req.language}/${req.module}/items.json`);

  let config: ModuleConfig;
  try {
    config = JSON.parse(readFileSync(configPath, 'utf-8')) as ModuleConfig;
  } catch (e) {
    throw new Error(`Could not parse ${req.language}/${req.module}/module.json: ${e instanceof Error ? e.message : e}`);
  }
  if (!Number.isInteger(config.lessonCount) || config.lessonCount < 1) {
    throw new Error(`Invalid lessonCount in ${req.language}/${req.module}/module.json`);
  }

  const lessons = parseLessonNumbers(req.lessons, config.lessonCount);
  return { config, lessons, robotVoice: robotVoiceFor(req.language) };
}

export function progressFor(total: number, completed: number, currentLesson: number | null): GenerationProgress {
  return {
    totalLessons: total,
    completedLessons: Math.min(completed, total),
    currentLesson,
    percent: total > 0 ? Math.round((Math.min(completed, total) / total) * 100) : 0,
  };
}
