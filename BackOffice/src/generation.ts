/**
 * Firestore REST helpers for the remote audio generation queue.
 * Mirrors AudioGeneration/docs/REMOTE-SCHEMA.md; keep fields in sync.
 */
import { FIREBASE } from './config';
import { currentEmail, token } from './firebase';
import { GenerationProgress, GenerationRequest, GenerationRequestInput, GenerationStatus } from './types';

export const GENERATION_REQUESTS = 'generationRequests';

const DOCS = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const BASE = `${DOCS}/${GENERATION_REQUESTS}`;

interface FsValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  nullValue?: unknown;
  arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
}

async function errorText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    const msg: string = j?.error?.message ?? `HTTP ${res.status}`;
    return msg;
  } catch {
    return `HTTP ${res.status}`;
  }
}

function fieldsFor(input: GenerationRequestInput): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {
    language: { stringValue: input.language },
    module: { stringValue: input.module },
    lessons: { stringValue: input.lessons },
    upload: { booleanValue: input.upload ?? false },
    dryRun: { booleanValue: input.dryRun ?? false },
    preview: { booleanValue: input.preview ?? false },
    requester: { stringValue: input.requester ?? currentEmail() },
    status: { stringValue: 'queued' },
    createdAt: { timestampValue: new Date().toISOString() },
  };
  return fields;
}

export async function createGenerationRequest(input: GenerationRequestInput): Promise<string> {
  const res = await fetch(BASE, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: fieldsFor(input) }),
  });
  if (!res.ok) throw new Error(`Generation request: ${await errorText(res)}`);
  const doc = await res.json() as { name: string };
  return doc.name.split('/').pop()!;
}

function stringField(v: FsValue | undefined, fallback = ''): string {
  return v?.stringValue ?? v?.timestampValue ?? fallback;
}

function numberField(v: FsValue | undefined): number {
  if (!v) return 0;
  return Number(v.integerValue ?? v.doubleValue ?? v.stringValue ?? 0) || 0;
}

export async function getGenerationRequest(id: string): Promise<GenerationRequest> {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${await token()}` },
  });
  if (!res.ok) throw new Error(`Generation request: ${await errorText(res)}`);
  const doc = await res.json() as { fields?: Record<string, FsValue> };
  const f = doc.fields ?? {};
  const progressFields = f.progress?.mapValue?.fields;
  const progress: GenerationProgress | null = progressFields ? {
    totalLessons: numberField(progressFields.totalLessons),
    completedLessons: numberField(progressFields.completedLessons),
    currentLesson: progressFields.currentLesson?.nullValue !== undefined
      ? null
      : numberField(progressFields.currentLesson),
    percent: numberField(progressFields.percent),
  } : null;
  return {
    id,
    language: stringField(f.language),
    module: stringField(f.module),
    lessons: stringField(f.lessons),
    upload: f.upload?.booleanValue ?? false,
    dryRun: f.dryRun?.booleanValue ?? false,
    preview: f.preview?.booleanValue ?? false,
    requester: stringField(f.requester),
    status: stringField(f.status, 'queued') as GenerationStatus,
    progress,
    logs: (f.logs?.arrayValue?.values ?? []).map((v) => v.stringValue ?? ''),
    error: f.error?.nullValue !== undefined ? null : (f.error?.stringValue ?? null),
    createdAt: f.createdAt?.timestampValue ?? f.createdAt?.stringValue,
    updatedAt: f.updatedAt?.timestampValue ?? f.updatedAt?.stringValue,
    startedAt: f.startedAt?.timestampValue ?? f.startedAt?.stringValue,
    finishedAt: f.finishedAt?.timestampValue ?? f.finishedAt?.stringValue,
  };
}
