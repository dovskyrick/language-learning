/**
 * expo-av implementation of AudioEngine.
 * To migrate to expo-audio (or another backend), add a sibling class that
 * implements AudioEngine and switch the factory in ./index.ts.
 */
import { Audio, AVPlaybackStatus } from 'expo-av';
import {
  AudioEngine,
  AudioSource,
  EMPTY_PLAYBACK_STATUS,
  PlaybackListener,
  PlaybackStatus,
} from './types';

function mapStatus(status: AVPlaybackStatus): PlaybackStatus {
  if (!status.isLoaded) return EMPTY_PLAYBACK_STATUS;
  return {
    loaded: true,
    playing: status.isPlaying,
    buffering: status.isBuffering,
    positionMs: status.positionMillis ?? 0,
    durationMs: status.durationMillis ?? 0,
    didFinish: status.didJustFinish ?? false,
  };
}

export class ExpoAvAudioEngine implements AudioEngine {
  readonly id = 'expo-av';

  private sound: Audio.Sound | null = null;
  private listeners = new Set<PlaybackListener>();
  private lastStatus: PlaybackStatus = EMPTY_PLAYBACK_STATUS;
  private audioModeReady = false;

  private async ensureAudioMode(): Promise<void> {
    if (this.audioModeReady) return;
    await Audio.setAudioModeAsync({
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: false,
      playThroughEarpieceAndroid: false,
    });
    this.audioModeReady = true;
  }

  private emit(status: PlaybackStatus): void {
    this.lastStatus = status;
    for (const listener of this.listeners) listener(status);
  }

  async load(source: AudioSource, options?: { autoPlay?: boolean }): Promise<void> {
    await this.ensureAudioMode();
    await this.unload();

    try {
      const { sound } = await Audio.Sound.createAsync(
        { uri: source.uri, headers: source.headers },
        {
          shouldPlay: options?.autoPlay ?? true,
          progressUpdateIntervalMillis: 250,
        },
        (status) => this.emit(mapStatus(status)),
      );
      this.sound = sound;
      const status = await sound.getStatusAsync();
      // Emit immediately so the UI leaves the loading state even before the first tick.
      this.emit(mapStatus(status));
    } catch (error) {
      this.emit(EMPTY_PLAYBACK_STATUS);
      throw error instanceof Error ? error : new Error('Could not load audio file');
    }
  }

  async play(): Promise<void> {
    if (!this.sound) throw new Error('No audio loaded');
    await this.sound.playAsync();
  }

  async pause(): Promise<void> {
    if (!this.sound) throw new Error('No audio loaded');
    await this.sound.pauseAsync();
  }

  async seekTo(positionMs: number): Promise<void> {
    if (!this.sound) throw new Error('No audio loaded');
    await this.sound.setPositionAsync(positionMs);
  }

  async unload(): Promise<void> {
    const sound = this.sound;
    if (!sound) return;
    this.sound = null;
    try {
      await sound.unloadAsync();
    } catch {
      // Nothing useful to do if unloading fails; the sound is discarded either way.
    }
    this.emit(EMPTY_PLAYBACK_STATUS);
  }

  async getStatus(): Promise<PlaybackStatus> {
    if (!this.sound) return this.lastStatus;
    const status = await this.sound.getStatusAsync();
    return mapStatus(status);
  }

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
