# TODO: remote audio on Fly (Dec 16)

BackOffice queues a Firestore request; Fly polls and renders. About 1 hour plus first deploy.

## 1. Review code
- [ ] Implementation is on `remote-generation`; run `cd AudioGeneration && npm run build && npm run test:curriculum`.
- [ ] For follow-up coding, use model `deepseek/deepseek-v4-pro` with `AudioGeneration/docs/PLAN-remote-generation.md`.

## 2. Firebase rules (human)
- [ ] Review `CloudFunctions/firestore.rules`, then publish with `cd CloudFunctions && firebase deploy --only firestore:rules`.
- [ ] Confirm admins can create `generationRequests` and read status; Fly uses Admin SDK.

## 3. Fly setup (human)
- [ ] Match `app` and region in root `fly.toml`; run `fly auth login`, then `fly apps create <name>`.
- [ ] Create volume: `fly volumes create audio_data --size 1 --region cdg` (use your region).
- [ ] Set secrets: `fly secrets set OPENAI_API_KEY=... FIREBASE_SERVICE_ACCOUNT_B64="$(base64 -w0 AudioGeneration/firebase-service-account.json)"`.
- [ ] Deploy from the repo root: `fly deploy`.

## 4. Test and finish
- [ ] Create a `generationRequests` doc: `greek` / `module1` / `1`, `dryRun: true`, `upload: false`, `status: "queued"`.
- [ ] Watch it become `running`, then `done`, with progress and logs updating.
- [ ] Queue lesson 1 with `upload: true`; confirm audio, timeline, and manifest in Firebase.
- [ ] Check cache survives: `fly ssh console -C "ls /data/tts-cache"`.
- [ ] Rename this file to `DONE-remote-audio-dec-16.md`.
