# Audio pipeline (current)

Source of truth is `curriculum/<language>/<module>/`:

- `module.json` — settings, `lessonCount`, themes
- `items.json` — vocabulary/phrase items and the lesson each is introduced in
- `lessons/lessonNN.json` — lines, pauses, item ids, status (`draft` → `checked` → `approved` → `published`)
- `scripts/lessonNN.txt` — human-readable script
- `reports/coverage.json` — derived item coverage

See `curriculum/README.md` and `curriculum/RUNBOOK.md` for writing lessons.

## Render and upload

Human entry point: `npm run generate` (`src/generate.ts`) scans `curriculum/` for languages and modules, asks language → module → lessons (`all`, `N`, `A-B`) → upload, then runs the renderer below.

Renderer: `src/engine/render.ts` (`npm run lesson:render -- <language>/<module> <N|A-B|all> [--dry-run] [--preview] [--upload]`):

1. Reads lesson JSON and `items.json`.
2. Picks a voice per line (`src/engine/voices.ts`):
   - `say` instructor text → OpenAI narrator voice
   - target phrase (2+ words) → OpenAI target voice
   - target single word or build-up piece → eSpeak NG + MBROLA robot (`mb-gr2` Greek, `mb-fr4` French, `mb-it3` Italian, `mb-es1` Spanish)
   - explicit `"voice": "robot" | "openai"` overrides the automatic choice
3. Trims, loudness-matches, inserts pauses, encodes one MP3 per lesson plus `.timeline.json`.
4. Writes local files to `output/lessons/<language>/<module>/lessonNN.mp3` and `.timeline.json`; skips `draft` lessons.
5. With `--upload`: uploads to `audio-lessons/<language>-<module>-lessonNN.mp3` and `lesson-metadata/<language>-<module>-lessonNN.timeline.json`, then upserts `Lesson N · title` into `../manifest.json` and uploads the manifest once at the end.

OpenAI clips are cached by model/voice/speed/text hash in `output/tts-cache/`. Cost is tracked in `cost-tracker.json`; rendering stops cleanly when the budget is hit and resumes from cache on rerun.

`--dry-run` prints voicing decisions and estimated cost without spending. `--preview` renders offline with eSpeak stand-ins (`.preview.mp3`, never uploaded). `--upload` cannot combine with either.

## Manifest

`src/engine/manifest.ts` upserts module lessons under `Module N` in `../manifest.json`. `src/manifest-updater.ts` (`npm run update-manifest`) refreshes legacy `lessons-content/` entries while preserving module entries.

## Code map

| Path | Role |
|---|---|
| `src/curriculum/` | scheduler, brief, checker, script renderer, CLI |
| `src/generate.ts` | interactive `npm run generate` menu (languages/modules from `curriculum/`) |
| `src/engine/` | voices, renderer, loudness, manifest upsert |
| `src/syllables/` | syllabifier, robot eSpeak/MBROLA wrapper, PCM tools, syllable library upload/review |
| `src/firebase-storage.ts` | Firebase Admin upload service |
| `src/cost-tracker.ts` | budget + spend log |
| `src/index.ts`, `src/lesson-*.ts`, `src/vocab-*.ts` | legacy `lessons-content/` + vocabulary pipeline (`npm run generate:legacy`, `repair-vocab`); not used by the curriculum renderer |

## Other commands

- `npm run syllables` / `syllables:espeak` — build syllable library
- `npm run syllables:upload` / `syllables:reviews` — BackOffice syllable workflows
- `npm run set-admin -- you@example.com` — grant admin claim
- `npm run status`, `update-manifest`, `repair-vocab` — legacy vocabulary tools
