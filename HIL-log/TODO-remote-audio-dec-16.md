# TODO: remote audio on Fly (Dec 16)

Render lessons on Fly while keeping the same local menu. About 1 hour plus first deploy.

## 1. Open coding session
- [ ] Use model `deepseek/deepseek-v4-pro` for the implementation.
- [ ] Start a fresh session on branch `remote-generation`, then paste:

```text
Implement the remote-generation MVP in AudioGeneration/docs/PLAN-remote-generation.md on branch remote-generation. Add Dockerfile, .dockerignore, fly.toml, base64 Firebase secret entrypoint, bearer-protected batch endpoint with status/log polling, volume-backed tts-cache and cost-tracker, and a remote mode for the existing interactive menu. Keep local rendering unchanged. Run tests and give exact Fly setup commands; do not deploy or set secrets.
```

## 2. Fly setup (human)
- [ ] `fly auth login`, then create the app and a 1 GB volume in your preferred region.
- [ ] Set Fly secrets: `OPENAI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_B64`, `REMOTE_GENERATE_TOKEN`; follow the generated commands.

## 3. Test and finish
- [ ] Deploy, run a remote dry-run for Greek module 1, then lesson 1 with upload.
- [ ] Confirm audio and manifest appear in Firebase, and the TTS cache survives restart.
- [ ] Rename this file to `DONE-remote-audio-dec-16.md`.
