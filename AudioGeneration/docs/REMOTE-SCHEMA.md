# Remote generation request schema

BackOffice creates documents in Firestore collection `generationRequests` (default database).
The Fly poller claims queued jobs, processes one at a time, and writes progress, logs, and final status back.

## Request fields (written by BackOffice)

| Field | Type | Notes |
|---|---|---|
| `language` | string | e.g. `greek`, `french`, `italian`, `spanish`, `danish`, `finnish`, `portuguese`, `dutch`, `turkish`, `polish`, `vietnamese`, `indonesian`, `swedish`, `czech`, `norwegian`, `romanian`; must match `curriculum/<language>/` baked into the deploy |
| `module` | string | e.g. `module1` |
| `lessons` | string | `all`, a number like `1`, or a range like `1-5` |
| `upload` | boolean | Upload MP3/timeline and update Firebase `manifest.json` |
| `dryRun` | boolean | Free render plan; cannot combine with `upload` |
| `preview` | boolean | Offline eSpeak preview; cannot combine with `upload` |
| `requester` | string | Optional email/user identifier |
| `status` | string | Must start as `queued` |
| `createdAt` | timestamp | Recommended; oldest queued job is claimed first |

## Worker fields (written by Fly)

`status`: `queued` → `running` → `done` | `failed`.
Also `workerId`, `startedAt`, `finishedAt`, `updatedAt`, `progress` (`totalLessons`, `completedLessons`, `currentLesson`, `percent`), `logs` (last ~200 lines), and `error` (string or null).

BackOffice listens or polls the same document by ID to show status/logs. Admin users can write/read the collection per `CloudFunctions/firestore.rules`; the Fly worker uses the Admin SDK.
