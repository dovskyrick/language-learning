# Language Audio Player

Expo / React Native Android player for the rendered lessons in Firebase Storage.

## UI revamp (proposal branch `feature/ui-revamp`)

A quiet, editorial interface built around a small design system in `src/theme.ts`:

- Warm paper background, ink typography, one accent colour (deep green), hairline dividers.
- **Login**: focused, centred form with labels, validation and a single primary action.
- **Library**: flat list drill-down (language → module → lesson) with counts, numbered lesson rows,
  and working Android hardware back. No cards, shadows or debug chrome.
- **Player**: generous whitespace, lesson number + title, real-time progress driven by the audio
  engine (no fake `setInterval` clock), 15-second skips and a single play/pause control.

## Audio engine seam

The UI never imports `expo-av`. Playback sits behind the `AudioEngine` interface in
`src/audio/types.ts`:

```
screens/PlayerScreen.tsx
        │  usePlayback(lesson.storagePath)      src/audio/usePlayback.ts
        ▼
   AudioEngine (interface)                      src/audio/types.ts
        │
        ▼
ExpoAvAudioEngine (current)                     src/audio/ExpoAvAudioEngine.ts
```

To switch the lower audio layer (for example to `expo-audio`, `react-native-track-player`
or a native module):

1. Add a class implementing `AudioEngine` (load / play / pause / seekTo / unload / getStatus / subscribe).
2. Change the single factory line in `src/audio/index.ts`:
   `createAudioEngine()` → `return new YourNewEngine();`.

`App.tsx` injects the engine once through `AudioEngineProvider`; screens and hooks stay unchanged.
Playback position, duration, buffering and completion always come from the engine's status updates.

## Commands

```bash
npm install
npm run typecheck
npm start
```
