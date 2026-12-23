import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ladder from '../components/Ladder';
import { useProgress } from '../state/ProgressContext';
import { Lesson } from '../types';
import { ModuleRef, lessonName, lessonNumber } from '../utils/library';
import { theme } from '../theme';

interface ProgressViewProps {
  modules: ModuleRef[];
  activeModule: ModuleRef | null;
  onSelectModule: (key: string) => void;
  onOpenLesson: (lesson: Lesson) => void;
}

export default function ProgressView({
  modules,
  activeModule,
  onSelectModule,
  onOpenLesson,
}: ProgressViewProps) {
  const { completed, resetProgress } = useProgress();

  const lessons = activeModule?.lessons ?? [];
  const total = lessons.length;
  const completedCount = lessons.filter((lesson) => !!completed[lesson.id]).length;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  // The current lesson is the rung just above the knight; once finished, the last lesson can be replayed.
  const nextIndex = completedCount < total ? completedCount : -1;
  const nextLesson = nextIndex >= 0 ? lessons[nextIndex] : null;
  const listenLesson = nextLesson ?? lessons[total - 1] ?? null;
  const listenIndex = nextLesson ? nextIndex : total - 1;

  const confirmReset = () => {
    Alert.alert(
      'Reset progress?',
      'This clears every completed lesson saved on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetProgress();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Progress</Text>
        <Text style={styles.title}>Your journey</Text>
      </View>

      {modules.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}
        >
          {modules.map((module) => {
            const active = activeModule?.key === module.key;
            return (
              <TouchableOpacity
                key={module.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => onSelectModule(module.key)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {module.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {activeModule && total > 0 ? (
        <>
          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.stepText}>
                Step {completedCount} of {total}
              </Text>
              <Text style={styles.percent}>{percent}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${percent}%` }]} />
            </View>
          </View>

          {listenLesson && (
            <TouchableOpacity
              style={styles.nextCard}
              onPress={() => onOpenLesson(listenLesson)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={
                nextLesson
                  ? `Listen to lesson ${lessonNumber(listenLesson, listenIndex)}: ${lessonName(listenLesson)}`
                  : `Replay lesson ${lessonNumber(listenLesson, listenIndex)}: ${lessonName(listenLesson)}`
              }
            >
              <View style={styles.nextCardText}>
                <Text style={styles.nextEyebrow}>
                  {nextLesson
                    ? `Up next · Lesson ${lessonNumber(listenLesson, listenIndex)}`
                    : 'Ladder complete'}
                </Text>
                <Text style={styles.nextTitle} numberOfLines={1}>
                  {nextLesson
                    ? lessonName(listenLesson)
                    : `Replay · ${lessonName(listenLesson)}`}
                </Text>
              </View>
              <View style={styles.listenPill}>
                <Text style={styles.listenGlyph}>▶</Text>
                <Text style={styles.listenText}>{nextLesson ? 'Listen' : 'Replay'}</Text>
              </View>
            </TouchableOpacity>
          )}

          <Ladder
            lessons={lessons}
            completedCount={completedCount}
            onSelectLesson={onOpenLesson}
            onPressToken={listenLesson ? () => onOpenLesson(listenLesson) : undefined}
          />

          <TouchableOpacity
            style={styles.resetButton}
            onPress={confirmReset}
            activeOpacity={0.6}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Reset progress"
          >
            <Text style={styles.resetText}>Reset progress</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.notice}>
            {modules.length === 0 ? 'Nothing here yet.' : 'This module has no lessons yet.'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 14,
  },
  eyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
    marginBottom: 6,
  },
  title: {
    ...theme.typography.title,
    color: theme.colors.ink,
  },
  chipsScroll: {
    flexGrow: 0,
  },
  chips: {
    paddingHorizontal: 24,
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.ink,
  },
  chipTextActive: {
    color: theme.colors.surface,
  },
  summary: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 0,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stepText: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.ink,
    letterSpacing: -0.1,
  },
  percent: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: theme.colors.accent,
  },
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 24,
    marginTop: 14,
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
  },
  nextCardText: {
    flex: 1,
  },
  nextEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: theme.colors.accent,
    marginBottom: 4,
  },
  nextTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.ink,
    lineHeight: 21,
  },
  listenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.ink,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  listenGlyph: {
    fontSize: 10,
    color: theme.colors.surface,
    marginTop: -1,
  },
  listenText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.surface,
    letterSpacing: 0.2,
  },
  resetButton: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 2,
  },
  resetText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.faint,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 40,
  },
  notice: {
    ...theme.typography.body,
    color: theme.colors.muted,
    textAlign: 'center',
  },
});
