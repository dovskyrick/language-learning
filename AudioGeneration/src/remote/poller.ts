/**
 * Firestore-queued remote generation worker.
 * BackOffice writes a `generationRequests` document with status "queued".
 * This long-running Fly process polls for jobs, atomically claims one,
 * validates it against the baked-in curriculum/toolchain, runs the existing
 * renderer as a child process, and reports progress, logs, and final status.
 */
import 'dotenv/config';
import admin from 'firebase-admin';
import { spawn, spawnSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { hostname } from 'os';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config.js';
import { getFirestore } from '../firebase-admin.js';
import { CostTracker } from '../cost-tracker.js';
import { checkEspeak } from '../syllables/robot.js';
import { FFMPEG_BIN } from '../syllables/audio-io.js';
import {
  GENERATION_REQUESTS_COLLECTION,
  buildRenderArgs,
  parseGenerationRequest,
  progressFor,
  validateCurriculum,
  type GenerationProgress,
  type GenerationRequest,
  type ValidatedBatch,
} from './validation.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RENDER_SCRIPT = resolve(ROOT, 'src/engine/render.ts');
const TSX_CLI = resolve(ROOT, 'node_modules/tsx/dist/cli.mjs');
const CURRICULUM_ROOT = resolve(ROOT, 'curriculum');

const envInt = (name: string, fallback: number): number => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const POLL_INTERVAL_MS = envInt('POLL_INTERVAL_MS', 300_000);
const JOB_STALE_MS = envInt('JOB_STALE_MS', 15 * 60_000);
const HEARTBEAT_MS = envInt('HEARTBEAT_MS', 10_000);
const COLLECTION = process.env.GENERATION_REQUESTS_COLLECTION || GENERATION_REQUESTS_COLLECTION;
const WORKER_ID = `${process.env.FLY_MACHINE_ID || hostname()}:${process.pid}`;

const MAX_LOG_LINES = 200;
const MAX_LOG_CHARS = 20_000;

const sleep = (ms: number) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function appendBounded(lines: string[], line: string): void {
  const clean = line.replace(/\x1b\[[0-9;]*m/g, '').trimEnd();
  if (!clean.trim()) return;
  lines.push(clean.length > 1000 ? `${clean.slice(0, 1000)}…` : clean);
  while (lines.length > MAX_LOG_LINES || lines.join('\n').length > MAX_LOG_CHARS) lines.shift();
}

class JobReporter {
  private logs: string[] = [];
  private progress: GenerationProgress;
  private chain: Promise<void> = Promise.resolve();

  constructor(private ref: admin.firestore.DocumentReference, totalLessons: number) {
    this.progress = progressFor(totalLessons, 0, null);
  }

  append(line: string): void {
    appendBounded(this.logs, line);
  }

  setProgress(total: number, completed: number, currentLesson: number | null): void {
    this.progress = progressFor(total, completed, currentLesson);
  }

  private enqueue(update: Record<string, unknown>): Promise<void> {
    const run = this.chain.catch(() => {}).then(async () => {
      await this.ref.update(update);
    });
    this.chain = run.catch((error) => {
      console.error(`⚠️ Firestore update failed: ${error instanceof Error ? error.message : error}`);
    });
    return run;
  }

  async flush(): Promise<void> {
    await this.enqueue({
      logs: [...this.logs],
      progress: { ...this.progress },
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  async finish(status: 'done' | 'failed', error: string | null): Promise<void> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.enqueue({
          status,
          error,
          logs: [...this.logs],
          progress: { ...this.progress },
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          finishedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return;
      } catch (e) {
        if (attempt === 2) throw e;
        await sleep(1000 * (attempt + 1));
      }
    }
  }
}

function timestampMs(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') return (fn as () => number).call(value);
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function checkToolchain(robotVoice: string): void {
  checkEspeak(robotVoice);
  if (robotVoice.startsWith('mb-')) {
    const mbrola = spawnSync('mbrola', ['-h']);
    if (mbrola.error || mbrola.status !== 0) {
      throw new Error('mbrola not found. Install mbrola and its language voice packages.');
    }
  }
  const ffmpeg = spawnSync(FFMPEG_BIN, ['-version']);
  if (ffmpeg.error || ffmpeg.status !== 0) {
    throw new Error(`ffmpeg not available (${FFMPEG_BIN}). Install ffmpeg or set FFMPEG_BIN.`);
  }
}

function checkBudget(): void {
  const costs = new CostTracker();
  if (costs.getBudgetLimit() > 0 && costs.getRemainingBudget() <= 0) {
    throw new Error('Budget limit reached in cost-tracker.json. Nothing was sent.');
  }
}

function checkUploadCredentials(): void {
  try {
    readFileSync(resolve(config.firebase.serviceAccountPath), 'utf-8');
  } catch {
    throw new Error(`Firebase service account not found at ${config.firebase.serviceAccountPath}`);
  }
}

function validateJob(req: GenerationRequest): ValidatedBatch {
  const batch = validateCurriculum(req, CURRICULUM_ROOT);
  checkBudget();
  checkToolchain(batch.robotVoice);
  if (!req.dryRun && !req.preview && !process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set');
  }
  if (req.upload) checkUploadCredentials();
  return batch;
}

interface ClaimedJob {
  ref: admin.firestore.DocumentReference;
  id: string;
  data: Record<string, unknown>;
}

async function claimNextJob(db: admin.firestore.Firestore): Promise<ClaimedJob | null> {
  const snap = await db.collection(COLLECTION).where('status', '==', 'queued').limit(20).get();
  const docs = [...snap.docs].sort((a, b) => {
    const at = timestampMs(a.data().createdAt) ?? 0;
    const bt = timestampMs(b.data().createdAt) ?? 0;
    return at - bt || a.id.localeCompare(b.id);
  });

  for (const candidate of docs) {
    const data = await db.runTransaction(async (tx) => {
      const current = await tx.get(candidate.ref);
      if (!current.exists) return null;
      const raw = current.data();
      if (!raw || raw.status !== 'queued') return null;
      tx.update(candidate.ref, {
        status: 'running',
        workerId: WORKER_ID,
        error: null,
        logs: [],
        progress: progressFor(0, 0, null),
        startedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return raw as Record<string, unknown>;
    });
    if (data) return { ref: candidate.ref, id: candidate.id, data };
  }
  return null;
}

async function requeueStaleJobs(db: admin.firestore.Firestore): Promise<void> {
  const snap = await db.collection(COLLECTION).where('status', '==', 'running').limit(20).get();
  for (const doc of snap.docs) {
    const data = doc.data();
    const lastUpdate = timestampMs(data.updatedAt) ?? timestampMs(data.startedAt);
    if (!lastUpdate || Date.now() - lastUpdate <= JOB_STALE_MS) continue;

    await db.runTransaction(async (tx) => {
      const current = await tx.get(doc.ref);
      if (!current.exists) return;
      const raw = current.data();
      if (!raw || raw.status !== 'running') return;
      const fresh = timestampMs(raw.updatedAt) ?? timestampMs(raw.startedAt);
      if (!fresh || Date.now() - fresh <= JOB_STALE_MS) return;
      const logs = Array.isArray(raw.logs)
        ? raw.logs.filter((line): line is string => typeof line === 'string').slice(-(MAX_LOG_LINES - 1))
        : [];
      logs.push(`↻ Requeued after stale worker timeout (${WORKER_ID})`);
      tx.update(doc.ref, {
        status: 'queued',
        workerId: null,
        error: null,
        logs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
    console.log(`↻ Requeued stale job ${doc.id}`);
  }
}

function runRenderer(
  req: GenerationRequest,
  batch: ValidatedBatch,
  reporter: JobReporter,
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((resolvePromise, reject) => {
    const renderArgs = buildRenderArgs(req);
    const useLocalTsx = existsSync(TSX_CLI);
    const command = useLocalTsx ? process.execPath : 'tsx';
    const args = useLocalTsx ? [TSX_CLI, RENDER_SCRIPT, ...renderArgs] : [RENDER_SCRIPT, ...renderArgs];
    const child = spawn(command, args, {
      cwd: ROOT,
      env: { ...process.env, REMOTE_PROGRESS: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let settled = false;

    const onLine = (line: string) => {
      const clean = line.replace(/\x1b\[[0-9;]*m/g, '');
      if (clean.startsWith('::progress::')) {
        try {
          const p = JSON.parse(clean.slice('::progress::'.length)) as {
            completed?: number;
            lesson?: number | null;
          };
          reporter.setProgress(batch.lessons.length, p.completed ?? 0, p.lesson ?? null);
          void reporter.flush().catch(() => {});
        } catch {
          reporter.append(clean);
        }
        return;
      }
      reporter.append(clean);
    };

    const attach = (stream: NodeJS.ReadableStream | null): void => {
      if (!stream) return;
      let buffer = '';
      stream.on('data', (chunk: Buffer | string) => {
        buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) onLine(line);
      });
      stream.on('end', () => {
        if (buffer) onLine(buffer);
      });
    };
    attach(child.stdout);
    attach(child.stderr);

    child.on('error', (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    child.on('close', (code, signal) => {
      if (!settled) {
        settled = true;
        resolvePromise({ code, signal });
      }
    });
  });
}

async function processJob(job: ClaimedJob): Promise<void> {
  const reporter = new JobReporter(job.ref, 0);
  let heartbeat: NodeJS.Timeout | null = null;

  try {
    const req = parseGenerationRequest(job.data);
    const batch = validateJob(req);
    reporter.setProgress(batch.lessons.length, 0, null);
    await reporter.flush();

    heartbeat = setInterval(() => {
      void reporter.flush().catch(() => {});
    }, HEARTBEAT_MS);

    const { code, signal } = await runRenderer(req, batch, reporter);
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }

    if (code === 0) {
      reporter.append(`✓ Completed ${req.language}/${req.module} (${req.lessons})${req.upload ? ', uploaded' : ''}.`);
      await reporter.finish('done', null);
    } else {
      const reason = signal ? `Renderer stopped by signal ${signal}` : `Renderer exited with code ${code}`;
      reporter.append(`✗ ${reason}`);
      await reporter.finish('failed', reason);
    }
  } catch (error) {
    if (heartbeat) clearInterval(heartbeat);
    const message = error instanceof Error ? error.message : String(error);
    reporter.append(`✗ ${message}`);
    try {
      await reporter.finish('failed', message);
    } catch (finishError) {
      console.error(`⚠️ Could not mark job ${job.id} failed: ${finishError instanceof Error ? finishError.message : finishError}`);
    }
    console.error(`✗ Job ${job.id} failed: ${message}`);
  }
}

async function main(): Promise<void> {
  const once = process.argv.includes('--once');
  const db = getFirestore();
  console.log(
    `🛰  Remote generation poller started (${WORKER_ID}); collection=${COLLECTION}, ` +
    `interval=${Math.round(POLL_INTERVAL_MS / 1000)}s` +
    (once ? ', once' : ''),
  );

  let stopping = false;
  const stop = (): void => {
    stopping = true;
    console.log('… Stopping after current job');
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);

  while (!stopping) {
    try {
      await requeueStaleJobs(db);
      const job = await claimNextJob(db);
      if (job) {
        console.log(`▶ Claimed job ${job.id}`);
        await processJob(job);
        console.log(`■ Finished job ${job.id}`);
        if (once) break;
        continue;
      }
      if (once) break;
    } catch (error) {
      console.error(`⚠️ Poll error: ${error instanceof Error ? error.message : error}`);
      if (once) {
        process.exitCode = 1;
        break;
      }
    }
    await sleep(POLL_INTERVAL_MS);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`✗ Poller failed: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });
}
