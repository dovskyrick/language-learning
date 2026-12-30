import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLibrary } from '../state/LibraryContext';
import { useProgress } from '../state/ProgressContext';
import { Language, Lesson, Level } from '../types';
import { parseLessonTitle } from '../utils/title';
import { makeModuleKey, progressKey } from '../utils/library';
import {
  TOP_LANGUAGES,
  TopLanguage,
  matchTopLanguage,
  matchesLanguageQuery,
  normalizeLanguageText,
  topLanguageTerms,
} from '../data/languages';
import { theme } from '../theme';

interface LibraryViewProps {
  onOpenLesson: (lesson: Lesson, moduleKey: string) => void;
  /** False while another screen is pushed on top (e.g. the player). */
  focused: boolean;
}

type ViewMode = 'languages' | 'levels' | 'lessons';

/** One row in the language search / waiting-list view. */
interface LanguageRow {
  key: string;
  kind: 'available' | 'waiting';
  id: string;
  name: string;
  rank: number;
  language?: Language;
  terms: string[];
}

interface LanguageSection {
  title: string;
  data: LanguageRow[];
}

const UNRANKED = TOP_LANGUAGES.length + 1;

/** The existing drill-down library (language → module → lesson), kept intact. */
export default function LibraryView({ onOpenLesson, focused }: LibraryViewProps) {
  const { manifest } = useLibrary();
  const { completed } = useProgress();

  const [viewMode, setViewMode] = useState<ViewMode>('languages');
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [query, setQuery] = useState('');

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

  // Available rows come from the manifest; everything else in the top 50 joins the waiting list.
  const availableRows: LanguageRow[] = manifest.languages
    .map((language) => {
      const top = matchTopLanguage(language);
      const terms = Array.from(
        new Set(
          [
            normalizeLanguageText(language.id),
            normalizeLanguageText(language.name),
            ...(top ? topLanguageTerms(top) : []),
          ].filter(Boolean),
        ),
      );
      return {
        key: `available-${language.id}`,
        kind: 'available' as const,
        id: language.id,
        name: language.name,
        rank: top?.rank ?? UNRANKED,
        language,
        terms,
      };
    })
    .sort((a, b) => a.rank - b.rank);

  const availableTopIds = new Set(
    manifest.languages
      .map((language) => matchTopLanguage(language))
      .filter((top): top is TopLanguage => !!top)
      .map((top) => top.id),
  );

  const waitingRows: LanguageRow[] = TOP_LANGUAGES.filter(
    (language) => !availableTopIds.has(language.id),
  ).map((language) => ({
    key: `waiting-${language.id}`,
    kind: 'waiting',
    id: language.id,
    name: language.name,
    rank: language.rank,
    terms: topLanguageTerms(language),
  }));

  const trimmedQuery = query.trim();
  const filtering = trimmedQuery.length > 0;
  const availableMatches = filtering
    ? availableRows.filter((row) => matchesLanguageQuery(trimmedQuery, row.terms))
    : availableRows;
  const waitingMatches = filtering
    ? waitingRows.filter((row) => matchesLanguageQuery(trimmedQuery, row.terms))
    : waitingRows;

  const languageSections: LanguageSection[] = [];
  if (availableMatches.length > 0) {
    languageSections.push({ title: 'Available now', data: availableMatches });
  }
  if (waitingMatches.length > 0) {
    languageSections.push({ title: 'In the waiting list', data: waitingMatches });
  }

  const openLanguage = (language: Language) => {
    setQuery('');
    setSelectedLanguage(language);
    setViewMode('levels');
  };

  const showWaitingInfo = (name: string) => {
    Alert.alert(
      `${name} is in the waiting list`,
      `Lessons for ${name} aren't available yet. Send a donation to request it — donation links aren't in the app yet.`,
      [{ text: 'OK' }],
    );
  };

  const showRequestInfo = (name: string) => {
    Alert.alert(
      'Request a language',
      `Donations to request ${name} aren't set up in the app yet. This button is a placeholder while donation links are added.`,
      [{ text: 'OK' }],
    );
  };

  const handleItemPress = (item: Level | Lesson) => {
    if (viewMode === 'levels') {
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

  const displayData: Array<Level | Lesson> = (() => {
    if (viewMode === 'levels' && selectedLanguage) return selectedLanguage.levels;
    if (viewMode === 'lessons' && selectedLevel) return selectedLevel.lessons;
    return [];
  })();

  const rankLabel = (rank: number) =>
    rank <= TOP_LANGUAGES.length ? String(rank).padStart(2, '0') : '';

  const renderLanguageRow = ({ item }: { item: LanguageRow }) => {
    if (item.kind === 'available' && item.language) {
      const language = item.language;
      const count = language.levels.length;
      const done = language.levels.reduce(
        (sum, level) => sum + doneInModule(makeModuleKey(language.id, level.id), level.lessons),
        0,
      );
      const meta = `${count} ${count === 1 ? 'module' : 'modules'}${done > 0 ? ` · ${done} done` : ''}`;

      return (
        <TouchableOpacity
          style={styles.row}
          onPress={() => openLanguage(language)}
          activeOpacity={0.55}
        >
          <Text style={styles.rowIndex}>{rankLabel(item.rank)}</Text>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle} numberOfLines={2}>
              {language.name}
            </Text>
            <Text style={styles.rowMeta}>{meta}</Text>
          </View>
          <View style={styles.rowRight}>
            <Text style={styles.chevron}>›</Text>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => showWaitingInfo(item.name)}
        activeOpacity={0.55}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, in the waiting list`}
      >
        <Text style={styles.rowIndex}>{rankLabel(item.rank)}</Text>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.rowMeta}>Not available yet · tap to request</Text>
        </View>
        <View style={styles.rowRight}>
          <View style={styles.waitingBadge}>
            <Text style={styles.waitingBadgeText}>Waiting list</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderItem = ({ item }: { item: Level | Lesson }) => {
    const isLesson = viewMode === 'lessons';
    const lesson = isLesson ? (item as Lesson) : null;
    const parsed = lesson ? parseLessonTitle(lesson.title) : null;
    const lessonDone =
      lesson && currentModuleKey ? !!completed[progressKey(currentModuleKey, lesson.id)] : false;

    let primary = 'Unknown';
    let meta: string | null = null;

    if ('name' in item) {
      primary = item.name;
      const count = item.lessons.length;
      const moduleKey = selectedLanguage ? makeModuleKey(selectedLanguage.id, item.id) : null;
      const done = moduleKey ? doneInModule(moduleKey, item.lessons) : 0;
      meta = `${count} ${count === 1 ? 'lesson' : 'lessons'}${done > 0 ? ` · ${done} done` : ''}`;
    } else if ('title' in item) {
      primary = parsed ? parsed.name : item.title;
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

  const emptyComponent = filtering ? (
    <View style={styles.requestCard}>
      <Text style={styles.requestEyebrow}>Not in the waiting list</Text>
      <Text style={styles.requestTitle}>“{trimmedQuery}” isn’t on our list yet</Text>
      <Text style={styles.requestBody}>
        Send a donation to request {trimmedQuery} as a new language. Enough requests help us decide
        what to add next.
      </Text>
      <TouchableOpacity
        style={styles.donateButton}
        onPress={() => showRequestInfo(trimmedQuery)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Donate to request ${trimmedQuery}`}
      >
        <Text style={styles.donateButtonText}>Donate to request {trimmedQuery}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.clearSearchButton}
        onPress={() => setQuery('')}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text style={styles.clearSearchLabel}>Clear search</Text>
      </TouchableOpacity>
    </View>
  ) : (
    <Text style={styles.notice}>Nothing here yet.</Text>
  );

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

        {viewMode === 'languages' && (
          <View style={styles.searchBox}>
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search languages"
              placeholderTextColor={theme.colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search languages"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.searchClear}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {viewMode === 'languages' ? (
        <SectionList
          sections={languageSections}
          keyExtractor={(item) => item.key}
          renderItem={renderLanguageRow}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionHeader}>{section.title}</Text>
          )}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={emptyComponent}
        />
      ) : (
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
      )}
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingHorizontal: 16,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.line,
    borderRadius: theme.radii.md,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.colors.ink,
  },
  searchClear: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.accent,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  sectionHeader: {
    ...theme.typography.eyebrow,
    color: theme.colors.muted,
    paddingTop: 14,
    paddingBottom: 4,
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
  waitingBadge: {
    backgroundColor: theme.colors.goldSoft,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  waitingBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.gold,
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
  requestCard: {
    marginTop: 12,
    padding: 20,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.line,
  },
  requestEyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.gold,
  },
  requestTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    color: theme.colors.ink,
    marginTop: 8,
  },
  requestBody: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginTop: 8,
  },
  donateButton: {
    marginTop: 16,
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  donateButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.surface,
  },
  clearSearchButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  clearSearchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.accent,
  },
});
