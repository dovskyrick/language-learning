# TODO: remote audio on Fly (Dec 16)

BackOffice queues a Firestore request; Fly polls and renders. About 1 hour plus first deploy.

## 1. Open coding session
- [ ] Use model `deepseek/deepseek-v4-pro` for the implementation.
- [ ] Start a fresh session on branch `remote-generation`, then paste:

```text
Implement the Firestore-queued remote-generation MVP in AudioGeneration/docs/PLAN-remote-generation.md on branch remote-generation. Add Dockerfile, .dockerignore, fly.toml, base64 Firebase secret entrypoint, Firestore job poller with atomic claiming, validation, status/progress/log updates, volume-backed tts-cache and cost-tracker, and the request schema for BackOffice. Keep local rendering unchanged. Run tests and give exact Fly and Firestore setup commands; do not deploy, create rules, or set secrets.
```

## 2. Firebase rules (human)
- [ ] Review the generated Firestore rules and publish them with `firebase deploy --only firestore:rules`.
- [ ] Confirm signed-in admins can create generation requests and read their status; Fly uses Admin SDK, bypassing rules.

## 3. Fly setup (human)
- [ ] `fly auth login`, then create the app and a 1 GB volume in your preferred region.
- [ ] Set secrets `OPENAI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_B64`; follow the generated commands.
- [ ] Keep one small machine polling, or configure scheduled machines.

## 4. Test and finish
- [ ] Deploy, queue a Greek module 1 dry-run request, then lesson 1 with upload.
- [ ] Watch status, progress, and logs in Firestore; confirm audio and manifest appear in Firebase.
- [ ] Restart the machine and confirm TTS cache survives.
- [ ] Rename this file to `DONE-remote-audio-dec-16.md`.
