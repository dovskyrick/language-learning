import React, { createContext, PropsWithChildren, useContext } from 'react';
import { AudioEngine } from './types';

const AudioEngineContext = createContext<AudioEngine | null>(null);

export function AudioEngineProvider({
  engine,
  children,
}: PropsWithChildren<{ engine: AudioEngine }>) {
  return <AudioEngineContext.Provider value={engine}>{children}</AudioEngineContext.Provider>;
}

export function useAudioEngine(): AudioEngine {
  const engine = useContext(AudioEngineContext);
  if (!engine) throw new Error('useAudioEngine must be used inside AudioEngineProvider');
  return engine;
}
