import { useCallback, useEffect, useRef, useState } from 'react';
import { getAudioSource } from '../services/firebase';
import { useAudioEngine } from './AudioEngineContext';

export type PlaybackPhase = 'loading' | 'ready' | 'error';

export interface PlaybackState {
  phase: PlaybackPhase;
  error: string | null;
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  didFinish: boolean;
}

const INITIAL_STATE: PlaybackState = {
  phase: 'loading',
  error: null,
  isPlaying: false,
  isBuffering: false,
  positionMs: 0,
  durationMs: 0,
  didFinish: false,
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Loads a lesson through the AudioEngine abstraction and exposes playback
 * state + controls to the UI. Position/duration always come from the engine.
 */
export function usePlayback(storagePath: string) {
  const engine = useAudioEngine();
  const [state, setState] = useState<PlaybackState>(INITIAL_STATE);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setState({ ...INITIAL_STATE, phase: 'loading' });
    try {
      const source = await getAudioSource(storagePath);
      if (requestId !== requestRef.current) return;
      await engine.load(source, { autoPlay: true });
    } catch (error) {
      if (requestId !== requestRef.current) return;
      setState({
        ...INITIAL_STATE,
        phase: 'error',
        error: errorMessage(error, 'Failed to load audio'),
      });
    }
  }, [engine, storagePath]);

  useEffect(() => {
    const unsubscribe = engine.subscribe((status) => {
      if (!status.loaded) return;
      setState((previous) => ({
        phase: 'ready',
        error: null,
        isPlaying: status.playing,
        isBuffering: status.buffering,
        positionMs: status.positionMs,
        durationMs: status.durationMs || previous.durationMs,
        didFinish: status.didFinish,
      }));
    });

    load();

    return () => {
      unsubscribe();
      requestRef.current += 1;
      engine.unload().catch(() => {});
    };
  }, [engine, load]);

  const attempt = useCallback(async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      setState((previous) => ({
        ...previous,
        phase: 'error',
        error: errorMessage(error, 'Playback failed'),
      }));
    }
  }, []);

  const toggle = useCallback(
    () =>
      attempt(async () => {
        if (state.isPlaying) {
          await engine.pause();
          return;
        }
        if (state.didFinish) await engine.seekTo(0);
        await engine.play();
      }),
    [attempt, engine, state.didFinish, state.isPlaying],
  );

  const seekTo = useCallback(
    (positionMs: number) =>
      attempt(async () => {
        const max = state.durationMs;
        const clamped = Math.max(0, max > 0 ? Math.min(positionMs, max) : positionMs);
        await engine.seekTo(clamped);
      }),
    [attempt, engine, state.durationMs],
  );

  const skipBy = useCallback(
    (deltaMs: number) => seekTo(state.positionMs + deltaMs),
    [seekTo, state.positionMs],
  );

  return { ...state, retry: load, toggle, seekTo, skipBy };
}
