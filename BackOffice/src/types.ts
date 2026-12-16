/** Mirror of AudioGeneration/src/syllables/manifest.ts. Keep in sync. */
export type ClipKind = 'whole' | 'syllable' | 'piece-tts';

export interface Clip {
  key: string;
  kind: ClipKind;
  text: string;
  path: string;
  ms: number;
}

export interface WordEntry {
  id: string;
  word: string;
  meaning: string;
  syllables: string[];
  expectedSyllables?: number;
  variant: string | null;
  auto: { ok: boolean; reason?: string };
  clips: Clip[];
}

export interface SyllableManifest {
  version: 1;
  language: string;
  module: string;
  generatedAt: string;
  model: string;
  voice: string;
  engine?: 'openai' | 'robot';
  library?: string;
  words: WordEntry[];
}

export type Rating = 'good' | 'ok' | 'bad';

export interface Review {
  language: string;
  module: string;
  library?: string;
  wordId: string;
  clipKey: string;
  kind: ClipKind;
  text: string;
  rating: Rating;
  tags: string[];
  note: string;
  by: string;
  updatedAt: string;
}

export const TAGS = ['wrong sound', 'wrong stress', 'cut early', 'cut late', 'choppy', 'noise', 'robotic', 'spelled out'];

// ---------- Remote audio generation (Firestore `generationRequests`) ----------

export type GenerationStatus = 'queued' | 'running' | 'done' | 'failed';

export interface GenerationRequestInput {
  language: string;
  module: string;
  lessons: string;
  upload?: boolean;
  dryRun?: boolean;
  preview?: boolean;
  requester?: string;
}

export interface GenerationProgress {
  totalLessons: number;
  completedLessons: number;
  currentLesson: number | null;
  percent: number;
}

export interface GenerationRequest {
  id: string;
  language: string;
  module: string;
  lessons: string;
  upload: boolean;
  dryRun: boolean;
  preview: boolean;
  requester: string;
  status: GenerationStatus;
  progress: GenerationProgress | null;
  logs: string[];
  error: string | null;
  createdAt?: string;
  updatedAt?: string;
  startedAt?: string;
  finishedAt?: string;
}

export const KIND_LABEL: Record<ClipKind, string> = {
  whole: 'Whole word',
  syllable: 'Syllable',
  'piece-tts': 'Robot piece',
};
