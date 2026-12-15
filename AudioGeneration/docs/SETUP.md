# Setup

All commands run from `AudioGeneration/`.

## 1. Dependencies

```bash
npm install
```

System tools: ffmpeg plus eSpeak NG/MBROLA for the robot voice:

```bash
sudo apt install ffmpeg espeak-ng mbrola mbrola-gr2 mbrola-fr4
```

The renderer uses `ffmpeg-static` if its binary downloaded, otherwise system `ffmpeg` (override with `FFMPEG_BIN`).

## 2. `.env`

Create/update `AudioGeneration/.env` (gitignored):

```env
OPENAI_API_KEY=sk-...
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json
FIREBASE_STORAGE_BUCKET=jim-c9df8.firebasestorage.app
```

Optional:

```env
BUDGET_LIMIT_EUR=10
TTS_MODEL=tts-1
NARRATOR_VOICE=alloy
TARGET_VOICE=alloy
TARGET_SPEED=1
```

## 3. Firebase service account (uploads)

1. Firebase Console → project `jim-c9df8` → ⚙ Project Settings → **Service Accounts**.
2. **Generate New Private Key**, download the JSON.
3. Save as `AudioGeneration/firebase-service-account.json` (gitignored).
4. Keep `FIREBASE_SERVICE_ACCOUNT_PATH` pointing at it.

The Admin SDK bypasses Storage rules for writes. Reads by the player/BackOffice use signed-in admin-claim users; rules are in `storage.rules`.

## 4. Budget

`cost-tracker.json` stores total spend and `budgetLimit` (EUR). The renderer records each OpenAI request and stops before exceeding the limit. Cached clips in `output/tts-cache/` are free on rerun. MBROLA robot lines are free and offline.

## 5. Verify

```bash
npm run test:curriculum     # unit tests (scheduler, checker, renderer, syllables)
npm test                    # OpenAI + Firebase connection check (legacy test script)
npm run generate -- --help                         # interactive menu help
npm run lesson:render -- greek/module1 1 --dry-run # free render plan
```

## Troubleshooting

- **`OPENAI_API_KEY` missing**: fix `.env`; or use `--preview` (offline eSpeak stand-in, never uploaded).
- **`firebase-service-account.json` not found**: see step 3; only needed for `--upload` or upload commands.
- **`espeak-ng` / voice not installed**: install packages from step 1; Greek uses `mb-gr2`, French `mb-fr4`.
- **TypeScript cannot find `fs`/`console`**: run `npm install` (`@types/node`).
- **Upload/permission errors**: check service account, bucket name, and Storage rules.
