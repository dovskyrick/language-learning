# Language Quest

Gamified version of the lesson player, living alongside the original
`LanguageAudioPlayer/` (which is unchanged). It reuses the same sign-in, Firebase
Storage manifest/audio access, audio engine seam and warm-paper theme.

## What is new

- **Two tabs**: **Library** (the existing language → module → lesson drill-down,
  now with completed ticks and done counts) and **Progress**.
- **Language search + waiting list**: the Library root lists available languages
  from the manifest first, then the other entries from the top-50 job-demand
  list (`src/data/languages.ts`, documented in
  `../docs/top-50-languages-jobs.md`) labelled **In the waiting list**. The
  search bar filters both groups by name/alias; a search that matches neither
  shows a **Donate to request** card (UI placeholder, no payment yet).
- **Progress ladder**: a minimalist zigzag ladder with one rung per lesson and a
  chess knight that climbs it. Completed rungs are filled, the next rung is
  outlined, and a slim progress bar plus an "Up next" card sit above it.
  Only the next unfinished lesson is available from this tab: tap the
  **Listen** card, the knight, or the highlighted rung to open it. Other rungs
  stay locked here (the Library still lists every lesson).
- **Level-up flow**: when a lesson audio finishes, it is marked complete and the
  player is replaced by the celebration screen. The knight climbs the ladder
  first; then a "Well done!" panel slides in with **Continue** (back to the
  Progress tab) and **Share on social media** (UI placeholder, no-op for now).
- **Local progress cache**: completed lessons are stored on-device in
  AsyncStorage under `language-quest-progress-v2`, keyed by
  `<language>/<module>::<lessonId>` so each language and module tracks progress
  separately. There is no server sync yet, and a "Reset progress" link in the
  Progress tab clears it for testing.

## Structure

```
App.tsx                       navigation + providers
src/state/LibraryContext.tsx  loads the manifest once after sign-in
src/state/ProgressContext.tsx AsyncStorage progress cache + complete/reset
src/screens/HomeScreen.tsx    brand bar + Library/Progress tabs
src/screens/PlayerScreen.tsx  existing player; finishes → Celebration
src/screens/CelebrationScreen.tsx  climb animation → Well done panel
src/data/languages.ts         top-50 languages in job-demand order + search helpers
src/views/LibraryView.tsx     drill-down library + language search / waiting list
src/views/ProgressView.tsx    progress bar, module chips, ladder, reset
src/components/Ladder.tsx     zigzag ladder + animated knight
src/components/BottomTabs.tsx Library / Progress tab bar
```

Unchanged from the original scaffold: `src/services/*`, `src/audio/*`,
`src/theme.ts`, `src/utils/time.ts`, `src/utils/title.ts`, `firebaseConfig.ts`.

## Commands

```bash
npm install
npm run typecheck
npm start
```

## APK

GitHub Actions workflow **Quest APK** (`.github/workflows/quest-apk.yml`) builds
this folder on pushes touching `LanguageQuest/**` or on manual dispatch.
Download the installable APK from the run's **Artifacts → `jim-quest-apk`**.
Android package: `com.gujtreklivomer.LanguageQuest` (installs alongside the
original player).
