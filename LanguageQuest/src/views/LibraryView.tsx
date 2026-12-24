import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLibrary } from '../state/LibraryContext';
import { useProgress } from '../state/ProgressContext';
import { Language, Lesson, Level } from '../types';
import { parseLessonTitle } from '../utils/title';
import { makeModuleKey, progressKey } from '../utils/library';
import { theme } from '../theme';

interface LibraryViewProps {
  onOpenLesson: (lesson: Lesson, moduleKey: string) => void;
  /** False while another screen is pushed on top (e.g. the player). */
  focused: boolean;
}

type ViewMode = 'languages' | 'levels' | 'lessons';

/** The existing drill-down library (language → module → lesson), kept intact. */
export default function LibraryView({ onOpenLesson, focused }: LibraryViewProps) {
  const { manifest } = useLibrary();
  const { completed } = useProgress();

  const [viewMode, setViewMode] = useState<ViewMode>('languages');
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);

  const handleBackPress = useCallback(() => {
    if (viewMode === 'lessons') {
      setViewMode('levels');
      setSelectedLevel(null);
    } else if (viewMode === 'levels') {
      setViewMode('languages');
      setSelectedLanguage(null);
    }
  }, [viewMode]);

  useEffect(() => {
    if (!focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (viewMode === 'languages') return false;
      handleBackPress();
      return true;
    });
    return () => subscription.remove();
  }, [focused, viewMode, handleBackPress]);

  if (!manifest) return null;

  // Progress is scoped to a language + module so identical lesson ids never collide.
  const currentModuleKey =
    selectedLanguage && selectedLevel ? makeModuleKey(selectedLanguage.id, selectedLevel.id) : null;
  const doneInModule = (moduleKey: string, lessons: Lesson[]) =>
    lessons.filter((item) => !!completed[progressKey(moduleKey, item.id)]).length;

  const handleItemPress = (item: Language | Level | Lesson) => {
    if (viewMode === 'languages') {
      setSelectedLanguage(item as Language);
      setViewMode('levels');
    } else if (viewMode === 'levels') {
      setSelectedLevel(item as Level);
      setViewMode('lessons');
    } else if (viewMode === 'lessons' && selectedLanguage && selectedLevel) {
      onOpenLesson(item as Lesson, makeModuleKey(selectedLanguage.id, selectedLevel.id));
    }
  };

  const header = (() => {
    if (viewMode === 'languages') {
      return { eyebrow: 'Library', title: 'Lessons' };
    }
    if (viewMode === 'levels' && selectedLanguage) {
      return { eyebrow: selectedLanguage.name, title: 'Modules' };
    }
    if (viewMode === 'lessons' && selectedLevel) {
      return { eyebrow: selectedLanguage?.name ?? 'Lessons', title: selectedLevel.name };
    }
    return { eyebrow: 'Library', title: 'Lessons' };
  })();

  const displayData: Array<Language | Level | Lesson> = (() => {
    if (viewMode === 'languages') return manifest.languages;
    if (viewMode === 'levels' && selectedLanguage) return selectedLanguage.levels;
    if (viewMode === 'lessons' && selectedLevel) return selectedLevel.lessons;
    return [];
  })();

  const renderItem = ({ item }: { item: Language | Level | Lesson }) => {
    const isLesson = viewMode === 'lessons';
    const lesson = isLesson ? (item as Lesson) : null;
    const parsed = lesson ? parseLessonTitle(lesson.title) : null;
    const lessonDone =
      lesson && currentModuleKey ? !!completed[progressKey(currentModuleKey, lesson.id)] : false;

    let primary = 'Unknown';
    let meta: string | null = null;

    if ('name' in item) {
      primary = item.name;
      if ('lessons' in item) {
        const count = item.lessons.length;
        const moduleKey = selectedLanguage ? makeModuleKey(selectedLanguage.id, item.id) : null;
        const done = moduleKey ? doneInModule(moduleKey, item.lessons) : 0;
        meta = `${count} ${count === 1 ? 'lesson' : 'lessons'}${done > 0 ? ` · ${done} done` : ''}`;
      }
    } else if ('title' in item) {
      primary = parsed ? parsed.name : item.title;
    }

    if (viewMode === 'languages' && 'levels' in item) {
      const count = item.levels.length;
      const done = item.levels.reduce(
        (sum, level) => sum + doneInModule(makeModuleKey(item.id, level.id), level.lessons),
        0,
      );
      meta = `${count} ${count === 1 ? 'module' : 'modules'}${done > 0 ? ` · ${done} done` : ''}`;
    }

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => handleItemPress(item)}
        activeOpacity={0.55}
      >
        {parsed && <Text style={styles.rowIndex}>{parsed.number.padStart(2, '0')}</Text>}
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {primary}
          </Text>
          {meta ? <Text style={styles.rowMeta}>{meta}</Text> : null}
        </View>
        <View style={styles.rowRight}>
          {lessonDone && (
            <View style={styles.doneBadge}>
              <Text style={styles.doneCheck}>✓</Text>
            </View>
          )}
          <Text style={styles.chevron}>›</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {viewMode !== 'languages' && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
              activeOpacity={0.6}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Text style={styles.backGlyph}>‹</Text>
            </TouchableOpacity>
          )}
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>{header.eyebrow}</Text>
            <Text style={styles.title} numberOfLines={1}>
              {header.title}
            </Text>
          </View>
        </View>
      </View>

      <FlatList
        data={displayData}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.notice}>Nothing here yet.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  notice: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginTop: 12,
    textAlign: 'center',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  headerText: {
    flex: 1,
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
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    gap: 14,
  },
  rowIndex: {
    width: 28,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: theme.colors.accent,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: theme.colors.ink,
    lineHeight: 23,
  },
  rowMeta: {
    ...theme.typography.caption,
    color: theme.colors.muted,
    marginTop: 2,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  doneBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneCheck: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.surface,
    includeFontPadding: false,
  },
  chevron: {
    fontSize: 28,
    lineHeight: 30,
    color: theme.colors.faint,
    fontWeight: '300',
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.line,
  },
});
