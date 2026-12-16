# Remote Audio Generation Plan

## Goal
Render lessons remotely on Fly so closing the PC or losing internet never interrupts jobs. Local setup stays familiar; this is a modest MVP, roughly difficulty 4 out of 10.

## Local CLI
Keep the existing interactive menu asking language, module, lessons, and upload. Add a remote mode, or separate command, sending those exact answers securely to Fly and automatically polling until done.

## Endpoint
Authenticated HTTPS endpoint accepts the batch, starts rendering in background, and returns a job id. Local CLI polls job status and streams logs. Protect everything with a shared bearer token.

## Cache
Mount a persistent Fly volume at `/data`; always persist `tts-cache` clips and `cost-tracker.json` there. The curriculum is baked into the image, so adding any new language needs one fresh deployment.

## Secrets
`fly secrets set` supplies encrypted runtime environment variables. Set `OPENAI_API_KEY`; store the Firebase service account base64 in `FIREBASE_SERVICE_ACCOUNT_B64`. The entrypoint decodes it into a temporary file and sets the path.

## Docker
Dockerfile uses Node 22 plus system ffmpeg, espeak-ng, and MBROLA voices `mb-gr2`/`mb-fr4`. Copy the repo root so `manifest.json` and curriculum resolve correctly. Keep `.dockerignore` excluding credentials and local output files.

## Difficulty
Difficulty 4/10. Most work is Docker, secrets wrapper, authenticated job endpoint, volume setup, and local CLI integration. Main risks are long-running jobs versus Fly auto-stop and the hardcoded cache paths.
