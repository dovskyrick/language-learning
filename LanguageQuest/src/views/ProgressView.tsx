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
import { ModuleRef, lessonName, lessonNumber } from '../utils/library';
import { theme } from '../theme';

interface ProgressViewProps {
  modules: ModuleRef[];
  activeModule: ModuleRef | null;
  onSelectModule: (key: string) => void;
}

export default function ProgressView({
  modules,
  activeModule,
  onSelectModule,
}: ProgressViewProps) {
  const { completed, resetProgress } = useProgress();

  const lessons = activeModule?.lessons ?? [];
  const total = lessons.length;
  const completedCount = lessons.filter((lesson) => !!completed[lesson.id]).length;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const nextIndex = lessons.findIndex((lesson) => !completed[lesson.id]);
  const nextLesson = nextIndex >= 0 ? lessons[nextIndex] : null;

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
            <Text style={styles.nextText} numberOfLines={2}>
              {nextLesson
                ? `Up next · Lesson ${lessonNumber(nextLesson, nextIndex)} · ${lessonName(nextLesson)}`
                : 'Every step complete. You reached the top!'}
            </Text>
          </View>

          <Ladder lessons={lessons} completedCount={completedCount} />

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
    paddingBottom: 4,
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
  nextText: {
    ...theme.typography.caption,
    color: theme.colors.muted,
    marginTop: 10,
    lineHeight: 18,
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
