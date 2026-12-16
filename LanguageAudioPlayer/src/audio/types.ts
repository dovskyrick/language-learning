/**
 * Contract between the UI and the audio playback layer.
 * Screens and hooks only ever talk to this interface, so the underlying
 * implementation (expo-av today, expo-audio or a native module later)
 * can be replaced without touching the UI.
 */
export interface AudioSource {
  uri: string;
  headers?: Record<string, string>;
}

export interface PlaybackStatus {
  loaded: boolean;
  playing: boolean;
  buffering: boolean;
  positionMs: number;
  durationMs: number;
  didFinish: boolean;
}

export type PlaybackListener = (status: PlaybackStatus) => void;

export interface AudioEngine {
  /** Short identifier, useful for diagnostics. */
  readonly id: string;
  /** Load a track. Replaces any previously loaded track. */
  load(source: AudioSource, options?: { autoPlay?: boolean }): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  seekTo(positionMs: number): Promise<void>;
  unload(): Promise<void>;
  getStatus(): Promise<PlaybackStatus>;
  /** Subscribe to playback updates. Returns an unsubscribe function. */
  subscribe(listener: PlaybackListener): () => void;
}

export const EMPTY_PLAYBACK_STATUS: PlaybackStatus = {
  loaded: false,
  playing: false,
  buffering: false,
  positionMs: 0,
  durationMs: 0,
  didFinish: false,
};
