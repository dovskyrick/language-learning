import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import { usePlayback } from '../audio';
import { useLibrary } from '../state/LibraryContext';
import { useProgress } from '../state/ProgressContext';
import { findModule, progressKey } from '../utils/library';
import { formatTime } from '../utils/time';
import { parseLessonTitle } from '../utils/title';
import { theme } from '../theme';

type PlayerScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Player'>;
type PlayerScreenRouteProp = RouteProp<RootStackParamList, 'Player'>;

interface PlayerScreenProps {
  navigation: PlayerScreenNavigationProp;
  route: PlayerScreenRouteProp;
}

const SKIP_MS = 15000;

function PlayGlyph() {
  return <View style={styles.playGlyph} />;
}

function PauseGlyph() {
  return (
    <View style={styles.pauseGlyph}>
      <View style={styles.pauseBar} />
      <View style={styles.pauseBar} />
    </View>
  );
}

export default function PlayerScreen({ navigation, route }: PlayerScreenProps) {
  const { lesson, moduleKey } = route.params;
  const playback = usePlayback(lesson.storagePath);
  const { manifest } = useLibrary();
  const { completeLesson } = useProgress();
  const [dragMs, setDragMs] = useState<number | null>(null);
  const finishHandledRef = useRef(false);

  useEffect(() => {
    setDragMs(null);
    finishHandledRef.current = false;
  }, [lesson.storagePath]);

  // Reaching the end of the audio marks the lesson complete and starts the climb.
  useEffect(() => {
    if (!playback.didFinish || finishHandledRef.current) return;
    finishHandledRef.current = true;
    let cancelled = false;

    const mod = findModule(manifest, moduleKey);
    const lessonKey = progressKey(moduleKey, lesson.id);
    const siblingKeys =
      mod && mod.lessons.length > 0
        ? mod.lessons.map((item) => progressKey(moduleKey, item.id))
        : [lessonKey];

    completeLesson(lessonKey, siblingKeys)
      .then((result) => {
        if (cancelled) return;
        navigation.replace('Celebration', {
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          moduleKey,
          previousCount: result.previousCount,
          newCount: result.newCount,
        });
      })
      .catch(() => {
        finishHandledRef.current = false;
      });

    return () => {
      cancelled = true;
    };
  }, [playback.didFinish, manifest, moduleKey, lesson, completeLesson, navigation]);

  const parsed = parseLessonTitle(lesson.title);
  const eyebrow = parsed ? `Lesson ${parsed.number.padStart(2, '0')}` : 'Lesson';
  const title = parsed ? parsed.name : lesson.title;

  const durationMs = playback.durationMs;
  const shownPositionMs = Math.min(
    dragMs ?? playback.positionMs,
    durationMs > 0 ? durationMs : dragMs ?? playback.positionMs,
  );
  const hasDuration = durationMs > 0;

  const goBack = () => navigation.goBack();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={goBack}
          activeOpacity={0.6}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backGlyph}>‹</Text>
        </TouchableOpacity>
      </View>

      {playback.phase === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={theme.colors.accent} />
          <Text style={styles.notice}>Loading lesson…</Text>
        </View>
      )}

      {playback.phase === 'error' && (
        <View style={styles.center}>
          <Text style={styles.eyebrow}>Unavailable</Text>
          <Text style={styles.errorTitle}>Couldn’t load this lesson</Text>
          <Text style={styles.errorMessage}>{playback.error}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={playback.retry} activeOpacity={0.85}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </TouchableOpacity>
        </View>
      )}

      {playback.phase === 'ready' && (
        <View style={styles.content}>
          <View style={styles.titleBlock}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Text style={styles.title}>{title}</Text>
          </View>

          <View style={styles.transport}>
            <View style={styles.progressBlock}>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={hasDuration ? durationMs : 1}
                value={hasDuration ? Math.min(shownPositionMs, durationMs) : 0}
                disabled={!hasDuration}
                onSlidingStart={() => setDragMs(playback.positionMs)}
                onValueChange={setDragMs}
                onSlidingComplete={(value) => {
                  setDragMs(null);
                  playback.seekTo(value);
                }}
                minimumTrackTintColor={theme.colors.ink}
                maximumTrackTintColor={theme.colors.line}
                thumbTintColor={theme.colors.ink}
              />
              <View style={styles.times}>
                <Text style={styles.time}>{formatTime(shownPositionMs)}</Text>
                <Text style={styles.time}>{formatTime(durationMs)}</Text>
              </View>
            </View>

            <View style={styles.controls}>
              <TouchableOpacity
                style={[styles.skipButton, dragMs !== null && styles.controlDisabled]}
                onPress={() => playback.skipBy(-SKIP_MS)}
                disabled={dragMs !== null}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel="Back 15 seconds"
              >
                <Text style={styles.skipText}>−15s</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.playButton}
                onPress={playback.toggle}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
              >
                {playback.isPlaying ? <PauseGlyph /> : <PlayGlyph />}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.skipButton, dragMs !== null && styles.controlDisabled]}
                onPress={() => playback.skipBy(SKIP_MS)}
                disabled={dragMs !== null}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel="Forward 15 seconds"
              >
                <Text style={styles.skipText}>+15s</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.hint, !playback.isBuffering && styles.hintHidden]}>
              {playback.isBuffering ? 'Buffering…' : ' '}
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 8,
    height: 56,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -4,
  },
  backGlyph: {
    fontSize: 30,
    lineHeight: 32,
    color: theme.colors.ink,
    marginTop: -2,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 56,
  },
  notice: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginTop: 12,
  },
  eyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
    marginBottom: 10,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  errorMessage: {
    ...theme.typography.body,
    color: theme.colors.muted,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 26,
  },
  primaryButton: {
    backgroundColor: theme.colors.ink,
    borderRadius: theme.radii.md,
    paddingHorizontal: 26,
    paddingVertical: 14,
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontSize: 15,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    paddingBottom: 20,
  },
  titleBlock: {
    paddingTop: 24,
  },
  title: {
    ...theme.typography.title,
    fontSize: 30,
    lineHeight: 36,
    color: theme.colors.ink,
  },
  transport: {
    flex: 1,
    justifyContent: 'center',
  },
  progressBlock: {
    width: '100%',
  },
  slider: {
    width: '100%',
    height: 36,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -2,
  },
  time: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: theme.colors.muted,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    marginTop: 34,
  },
  skipButton: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: theme.colors.ink,
  },
  controlDisabled: {
    opacity: 0.4,
  },
  playButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: theme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playGlyph: {
    width: 0,
    height: 0,
    borderTopWidth: 10,
    borderBottomWidth: 10,
    borderLeftWidth: 16,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: theme.colors.surface,
    marginLeft: 5,
  },
  pauseGlyph: {
    flexDirection: 'row',
    gap: 6,
  },
  pauseBar: {
    width: 5,
    height: 22,
    borderRadius: 1.5,
    backgroundColor: theme.colors.surface,
  },
  hint: {
    ...theme.typography.caption,
    color: theme.colors.muted,
    textAlign: 'center',
    marginTop: 24,
    minHeight: 18,
  },
  hintHidden: {
    opacity: 0,
  },
});
