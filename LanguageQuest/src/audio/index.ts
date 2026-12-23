import { ExpoAvAudioEngine } from './ExpoAvAudioEngine';
import { AudioEngine } from './types';

export * from './types';
export { AudioEngineProvider, useAudioEngine } from './AudioEngineContext';
export { usePlayback } from './usePlayback';

/**
 * Single switch point for the audio backend.
 * Swap ExpoAvAudioEngine for another AudioEngine implementation here.
 */
export function createAudioEngine(): AudioEngine {
  return new ExpoAvAudioEngine();
}
