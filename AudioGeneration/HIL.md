# HIL: generate a module's audio

Human-in-the-loop checklist for rendering a whole module and uploading it to the player. About 30 minutes per module.

## 1. Setup (once per PC)
- [ ] `cd ~/Dev/language-learning/AudioGeneration && npm install`
- [ ] `.env` has `OPENAI_API_KEY`; `firebase-service-account.json` is in this folder (see `docs/SETUP.md`).
- [ ] `sudo apt install espeak-ng mbrola mbrola-gr2 mbrola-fr4` (Greek uses `gr2`, French uses `fr4`).

## 2. Check the plan (free)
- [ ] `npm run lesson:render -- greek/module1 all --dry-run`
- [ ] Read the line count and estimated OpenAI cost. Shared phrases are cached, so real cost is lower.

## 3. Budget
- [ ] Optional: edit `budgetLimit` in `cost-tracker.json`. Rendering stops before going over it.

## 4. Render and upload
- [ ] `npm run lesson:render -- greek/module1 all --upload`
- [ ] Takes 15–30 minutes; each lesson uploads as soon as it is done.
- [ ] If it stops (budget or network), rerun the same command. Cached clips cost nothing.

## 5. Check and save
- [ ] Play lessons 1, 15 and 30 from `output/lessons/greek/module1/`. Send any "⚠ silent or too short" lines to Claude.
- [ ] Open the player → language → module → play a few lessons end to end.
- [ ] `git add ../manifest.json cost-tracker.json && git commit -m "Greek module 1 audio" && git push`

## Fixing one lesson later
- [ ] Edit `curriculum/<language>/<module>/lessons/lessonNN.json` (`"voice": "robot"` or `"openai"` overrides one line).
- [ ] `npm run lesson:render -- greek/module1 N --upload`
