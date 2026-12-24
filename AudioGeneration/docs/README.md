# AudioGeneration docs

Reference for agents and coders. Humans should start with `../HIL.md`.

| File | Read it when |
|---|---|
| `SETUP.md` | Installing tools, env vars, Firebase credentials, budget, testing |
| `PIPELINE.md` | How curriculum JSON becomes audio, uploads, and `manifest.json` |
| `curriculum/README.md` | Folder layout, commands, lesson status flow, creativity |
| `curriculum/RUNBOOK.md` | Writing a module's lessons as an AI session |
| `curriculum/method/method.md` | Lesson JSON format and writing rules |
| `curriculum/method/planner.md` | Planning `items.json` |
| `SAMPLES.md` | Non-neural TTS sample files and licenses |
| `PLAN-remote-generation.md` | Fly.io remote generation plan |
| `REMOTE-SCHEMA.md` | Firestore `generationRequests` request/status schema |
| `archive/plans/` | Historical plans (older pipelines; not current spec) |

Product-level specs live outside this folder in `../../company/`. Legacy pipelines still exist in `src/` (`index.ts`, vocab, syllables); see `PIPELINE.md` for which commands are current.
