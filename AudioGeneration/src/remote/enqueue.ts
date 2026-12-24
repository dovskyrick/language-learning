/**
 * Queue a remote generation request in Firestore from the command line.
 *
 *   npm run remote:enqueue -- italian/module1 all --upload
 *   npm run remote:enqueue -- spanish/module1 1-3 --dry-run
 *   npm run remote:enqueue -- italian/module1 all --upload --wait
 *
 * Works anywhere Firebase Admin credentials are available (locally with
 * firebase-service-account.json / .env, or on the Fly worker through
 * `fly ssh console`, where FIREBASE_SERVICE_ACCOUNT_B64 is already set).
 */
import 'dotenv/config';
import { existsSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import {
  GENERATION_REQUESTS_COLLECTION,
  parseGenerationRequest,
  validateCurriculum,
  type GenerationRequest,
} from './validation.js';

const sleep = (ms: number) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function usage(): never {
  console.error(
    'Usage: npm run remote:enqueue -- <language>/<module> <all | N | A-B> [--upload] [--dry-run] [--preview] [--requester=email] [--wait]',
  );
  process.exit(1);
}

function prepareCredentials(): void {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) return;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
  if (b64) {
    const path = join(tmpdir(), `firebase-service-account-${process.pid}.json`);
    writeFileSync(path, Buffer.from(b64.replace(/\s+/g, ''), 'base64'), { mode: 0o600 });
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH = path;
    return;
  }
  const decoded = '/tmp/firebase-service-account.json';
  if (existsSync(decoded)) {
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH = decoded;
    return;
  }
  const local = resolve('firebase-service-account.json');
  if (existsSync(local)) process.env.FIREBASE_SERVICE_ACCOUNT_PATH = local;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const positional = args.filter((a) => !a.startsWith('--'));
  const [target, lessons = 'all'] = positional;
  if (!target) usage();
  const [language, module] = target.split('/');
  if (!language || !module) usage();

  const requesterFlag = args.find((a) => a.startsWith('--requester='));
  const req: GenerationRequest = parseGenerationRequest({
    language,
    module,
    lessons,
    upload: flags.has('--upload'),
    dryRun: flags.has('--dry-run'),
    preview: flags.has('--preview'),
    requester: requesterFlag ? requesterFlag.slice('--requester='.length) : 'remote:enqueue',
  });

  // Validate against the local (baked-in) curriculum before touching Firestore.
  const batch = validateCurriculum(req, resolve('curriculum'));

  prepareCredentials();
  const admin = (await import('firebase-admin')).default;
  const { getFirestore } = await import('../firebase-admin.js');
  const db = getFirestore();
  const ref = await db.collection(GENERATION_REQUESTS_COLLECTION).add({
    language: req.language,
    module: req.module,
    lessons: req.lessons,
    upload: req.upload,
    dryRun: req.dryRun,
    preview: req.preview,
    requester: req.requester ?? 'remote:enqueue',
    status: 'queued',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  const mode = [
    req.upload ? 'upload' : '',
    req.dryRun ? 'dry-run' : '',
    req.preview ? 'preview' : '',
  ].filter(Boolean).join(', ') || 'render only';
  console.log(
    `✓ Queued ${ref.id}: ${req.language}/${req.module} lessons=${req.lessons} (${batch.lessons.length} lesson(s), ${mode})`,
  );

  if (!flags.has('--wait')) {
    console.log(`Track it in Firestore: ${GENERATION_REQUESTS_COLLECTION}/${ref.id}`);
    return;
  }

  console.log('… Waiting for the worker (Ctrl+C to stop watching)');
  let lastLog = '';
  let lastProgress = '';
  for (;;) {
    const snap = await ref.get();
    const data = snap.data() ?? {};
    const logs = Array.isArray(data.logs)
      ? data.logs.filter((line): line is string => typeof line === 'string')
      : [];
    let start = 0;
    if (logs.length === 0) {
      start = 0;
    } else if (lastLog) {
      const index = logs.lastIndexOf(lastLog);
      start = index >= 0 ? index + 1 : Math.max(0, logs.length - 1);
    }
    for (const line of logs.slice(start)) console.log(line);
    if (logs.length > 0) lastLog = logs[logs.length - 1];

    const progress = data.progress as { percent?: number; completedLessons?: number; totalLessons?: number } | undefined;
    if (progress && typeof progress.percent === 'number') {
      const summary = `${progress.completedLessons ?? 0}/${progress.totalLessons ?? 0} (${progress.percent}%)`;
      if (summary !== lastProgress) {
        console.log(`  progress: ${summary}`);
        lastProgress = summary;
      }
    }

    if (data.status === 'done') {
      console.log('✓ Job finished');
      return;
    }
    if (data.status === 'failed') {
      throw new Error(`Job failed: ${typeof data.error === 'string' ? data.error : 'unknown error'}`);
    }
    await sleep(10_000);
  }
}

main().catch((error) => {
  console.error(`✗ ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
