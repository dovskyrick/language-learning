# HIL: generate a module's audio

Human-in-the-loop checklist for rendering a whole module and uploading it to the player. About 30 minutes per module.

## 1. Setup (once per PC)
- [ ] `cd ~/Dev/language-learning/AudioGeneration && npm install`
- [ ] `.env` has `OPENAI_API_KEY`; `firebase-service-account.json` is in this folder (see `docs/SETUP.md`).
- [ ] `sudo apt install ffmpeg espeak-ng mbrola mbrola-gr2 mbrola-fr4 mbrola-it3 mbrola-es1` (Greek uses `gr2`, French `fr4`, Italian `it3`, Spanish `es1`). Portuguese, Dutch, Turkish, Polish, Vietnamese, Indonesian, Swedish, Czech, Norwegian and Romanian use eSpeak NG built-in voices; no extra packages.

## 2. Budget
- [ ] Optional: edit `budgetLimit` in `cost-tracker.json`. Rendering stops before going over it.

## 3. Render and upload
- [ ] `npm run generate`
- [ ] Pick the language (`french`, `greek`, `italian`, `spanish`, `danish`, `finnish`, `portuguese`, `dutch`, `turkish`, `polish`, `vietnamese`, `indonesian`, `swedish`, `czech`, `norwegian`, `romanian`), then the module (`module1`…), lessons `all`, and answer `y` to upload.
- [ ] Takes 15–30 minutes; each lesson uploads as soon as it is done.
- [ ] If it stops (budget or network), rerun `npm run generate` with the same choices. Cached clips cost nothing.

## 4. Check and save
- [ ] Play lessons 1, 15 and 30 from `output/lessons/<language>/<module>/`. Send any "⚠ silent or too short" lines to Claude.
- [ ] Open the player → language → module → play a few lessons end to end.
- [ ] `git add ../manifest.json cost-tracker.json && git commit -m "Greek module 1 audio" && git push`

## Fixing one lesson later
- [ ] Edit `curriculum/<language>/<module>/lessons/lessonNN.json` (`"voice": "robot"` or `"openai"` overrides one line).
- [ ] `npm run generate`, pick the module, type `N`, and answer `y` to upload.
