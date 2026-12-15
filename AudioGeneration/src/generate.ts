#!/usr/bin/env node
/**
 * Interactive module renderer: `npm run generate`
 * Asks for language → module → lessons → upload, then runs src/engine/render.ts.
 * Flags still pass through: `npm run generate -- greek/module1 all --upload`.
 */
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CURRICULUM = resolve(ROOT, 'curriculum');

export interface LanguageEntry {
  language: string;
  modules: { module: string; lessonCount?: number }[];
}

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Languages and modules that have a curriculum/<language>/<module>/module.json. */
export function discoverCurriculum(curriculumDir = CURRICULUM): LanguageEntry[] {
  if (!existsSync(curriculumDir)) return [];
  const entries: LanguageEntry[] = [];
  for (const language of readdirSync(curriculumDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(natural)) {
    const modules: LanguageEntry['modules'] = [];
    const langDir = resolve(curriculumDir, language);
    for (const module of readdirSync(langDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(natural)) {
      const configPath = resolve(langDir, module, 'module.json');
      if (!existsSync(configPath)) continue;
      let lessonCount: number | undefined;
      try {
        lessonCount = JSON.parse(readFileSync(configPath, 'utf-8')).lessonCount;
      } catch {
        // Show the module anyway; render.ts will report the broken module.json.
      }
      modules.push({ module, lessonCount });
    }
    if (modules.length) entries.push({ language, modules });
  }
  return entries;
}

function spawnRender(args: string[]): never {
  const renderScript = resolve(ROOT, 'src/engine/render.ts');
  const tsxCli = resolve(ROOT, 'node_modules/tsx/dist/cli.mjs');
  const result = existsSync(tsxCli)
    ? spawnSync(process.execPath, [tsxCli, renderScript, ...args], { stdio: 'inherit', cwd: ROOT })
    : spawnSync('tsx', [renderScript, ...args], { stdio: 'inherit', cwd: ROOT });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

async function main() {
  const passthrough = process.argv.slice(2);
  if (passthrough.includes('--help') || passthrough.includes('-h')) {
    console.log('Usage: npm run generate              interactive: language → module → lessons → upload');
    console.log('       npm run generate -- <language>/<module> <N | A-B | all> [--dry-run] [--preview] [--upload]');
    return;
  }
  if (passthrough.length) spawnRender(passthrough);

  const entries = discoverCurriculum();
  if (!entries.length) {
    console.error(`✗ No modules found under ${CURRICULUM}`);
    process.exit(1);
  }

  const rl = readline.createInterface({ input, output });
  const ask = async (prompt: string): Promise<string> => (await rl.question(prompt)).trim();

  const choose = async <T>(title: string, items: T[], label: (item: T) => string): Promise<T> => {
    console.log(`\n${title}`);
    items.forEach((item, i) => console.log(`  ${i + 1}) ${label(item)}`));
    for (;;) {
      const answer = await ask(`Choose [1-${items.length}] (default 1): `);
      if (!answer) return items[0];
      const n = Number(answer);
      if (Number.isInteger(n) && n >= 1 && n <= items.length) return items[n - 1];
      const named = items.find((item) => label(item).toLowerCase() === answer.toLowerCase());
      if (named) return named;
      console.log(`  Please choose 1-${items.length}.`);
    }
  };

  try {
    console.log('\n🎵 Generate module audio');
    const lang = await choose('Available languages:', entries, (e) => e.language);
    const mod = await choose(
      `Modules for ${lang.language}:`,
      lang.modules,
      (m) => `${m.module}${m.lessonCount ? ` (${m.lessonCount} lessons)` : ''}`,
    );

    let lessons = '';
    for (;;) {
      const answer = await ask('\nLessons: all, N, or A-B (default all): ');
      lessons = answer || 'all';
      if (/^(all|\d+|\d+-\d+)$/.test(lessons)) break;
      console.log('  Enter all, a lesson number, or a range like 1-5.');
    }

    let upload = false;
    for (;;) {
      const answer = (await ask('\nUpload to Firebase after rendering? [y/N]: ')).toLowerCase();
      if (!answer || answer === 'n' || answer === 'no') break;
      if (answer === 'y' || answer === 'yes') { upload = true; break; }
      console.log('  Answer y or n.');
    }

    const args = [`${lang.language}/${mod.module}`, lessons];
    if (upload) args.push('--upload');
    console.log(`\n▶ ${args.join(' ')}\n`);
    rl.close();
    spawnRender(args);
  } catch (e) {
    rl.close();
    // Ctrl+C / closed stdin
    if ((e as NodeJS.ErrnoException).code === 'ABORT_ERR') process.exit(130);
    throw e;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  });
}
