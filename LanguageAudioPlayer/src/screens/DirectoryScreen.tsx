import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { fetchManifest } from '../services/firebase';
import { currentEmail } from '../services/auth';
import { SignOutContext } from '../SignOutContext';
import { Manifest, Language, Level, Lesson } from '../types';
import { parseLessonTitle } from '../utils/title';
import { theme } from '../theme';

type DirectoryScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Directory'>;

interface DirectoryScreenProps {
  navigation: DirectoryScreenNavigationProp;
}

type ViewMode = 'languages' | 'levels' | 'lessons';

export default function DirectoryScreen({ navigation }: DirectoryScreenProps) {
  const signOut = useContext(SignOutContext);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('languages');
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);

  const loadManifest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchManifest();
      setManifest(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lessons');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManifest();
  }, [loadManifest]);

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
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (viewMode === 'languages') return false;
      handleBackPress();
      return true;
    });
    return () => subscription.remove();
  }, [viewMode, handleBackPress]);

  const handleItemPress = (item: Language | Level | Lesson) => {
    if (viewMode === 'languages') {
      setSelectedLanguage(item as Language);
      setViewMode('levels');
    } else if (viewMode === 'levels') {
      setSelectedLevel(item as Level);
      setViewMode('lessons');
    } else if (viewMode === 'lessons') {
      navigation.navigate('Player', { lesson: item as Lesson });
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

  const displayData = ((): Array<Language | Level | Lesson> => {
    if (viewMode === 'languages' && manifest) return manifest.languages;
    if (viewMode === 'levels' && selectedLanguage) return selectedLanguage.levels;
    if (viewMode === 'lessons' && selectedLevel) return selectedLevel.lessons;
    return [];
  })();

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="small" color={theme.colors.accent} />
          <Text style={styles.notice}>Loading lessons…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <Text style={styles.eyebrow}>Couldn’t load</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={loadManifest} activeOpacity={0.85}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.textButton} onPress={signOut} hitSlop={10}>
            <Text style={styles.textButtonLabel}>Sign out</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const renderItem = ({ item }: { item: Language | Level | Lesson }) => {
    const isLesson = viewMode === 'lessons';
    const lesson = isLesson ? (item as Lesson) : null;
    const parsed = lesson ? parseLessonTitle(lesson.title) : null;

    let primary = 'Unknown';
    let meta: string | null = null;

    if ('name' in item) {
      primary = item.name;
      if ('lessons' in item) {
        const count = item.lessons.length;
        meta = `${count} ${count === 1 ? 'lesson' : 'lessons'}`;
      }
    } else if ('title' in item) {
      primary = parsed ? parsed.name : item.title;
    }

    if (viewMode === 'languages' && 'levels' in item) {
      const count = item.levels.length;
      meta = `${count} ${count === 1 ? 'module' : 'modules'}`;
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
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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

      <View style={styles.footer}>
        <Text style={styles.footerEmail} numberOfLines={1}>
          {currentEmail()}
        </Text>
        <TouchableOpacity onPress={signOut} hitSlop={10} activeOpacity={0.6}>
          <Text style={styles.signOut}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  notice: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginTop: 12,
    textAlign: 'center',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 22,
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
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line,
  },
  footerEmail: {
    ...theme.typography.caption,
    color: theme.colors.muted,
    flex: 1,
  },
  signOut: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.accent,
  },
  errorMessage: {
    ...theme.typography.body,
    color: theme.colors.ink,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 24,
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
  textButton: {
    marginTop: 16,
    padding: 8,
  },
  textButtonLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.accent,
  },
});
