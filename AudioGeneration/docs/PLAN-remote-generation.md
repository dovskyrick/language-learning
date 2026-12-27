# Remote Audio Generation Plan

## Goal
Let BackOffice queue overnight batch renders through Firestore while Fly polls and processes them. This removes HTTP endpoints and local CLI changes entirely; difficulty drops to 3 out of 10.

## BackOffice App
Android writes a generation request document containing language, module, lessons, upload flag, and requester. It listens or polls that same document for queued, running, done, or failed status and logs.

## Poller
Fly checks every five to thirty minutes for queued jobs, atomically claims one, validates curriculum, budget, and installed robot voices, then renders and updates Firestore progress, logs, and final status.

## Cache
Mount a persistent Fly volume at `/data`; always store `tts-cache` clips and `cost-tracker.json` there. The curriculum stays baked into the image, so adding a new language requires one fresh redeployment.

## Secrets
`fly secrets set` supplies encrypted runtime environment variables. Set `OPENAI_API_KEY`; store the Firebase service account base64 in `FIREBASE_SERVICE_ACCOUNT_B64`. The same Admin SDK credentials read Firestore, write Storage, and upload manifests.

## Docker
Dockerfile uses Node 22 plus system ffmpeg, espeak-ng, and MBROLA voices `mb-gr2` (Greek), `mb-fr4` (French), `mb-it3` (Italian), `mb-es1` (Spanish). Finnish and Danish use espeak-ng's built-in `fi` and `da` voices. Portuguese (`pt`), Dutch (`nl`), Turkish (`tr`), Polish (`pl`), Vietnamese (`vi`), Indonesian (`id`), Swedish (`sv`), Czech (`cs`), Norwegian (`nb`) and Romanian (`ro`) also use espeak-ng built-in voices. Copy the repo root so `manifest.json` and curriculum resolve correctly. Keep `.dockerignore` excluding credentials and local output files.

## Difficulty
Difficulty 3/10. Work is Docker, Firestore polling and claiming, volume paths, and progress updates. Keep a Fly machine awake to poll, or use scheduled machines; lock jobs to prevent duplicates.
