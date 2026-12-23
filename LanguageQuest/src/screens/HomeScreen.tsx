import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useIsFocused } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import BottomTabs, { TabKey } from '../components/BottomTabs';
import LibraryView from '../views/LibraryView';
import ProgressView from '../views/ProgressView';
import { useLibrary } from '../state/LibraryContext';
import { SignOutContext } from '../SignOutContext';
import { Lesson } from '../types';
import { flattenModules } from '../utils/library';
import { theme } from '../theme';

type HomeNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;
type HomeRouteProp = RouteProp<RootStackParamList, 'Home'>;

interface HomeScreenProps {
  navigation: HomeNavigationProp;
  route: HomeRouteProp;
}

/** Signed-in shell: brand bar, active tab (Library or Progress) and bottom tabs. */
export default function HomeScreen({ navigation, route }: HomeScreenProps) {
  const signOut = useContext(SignOutContext);
  const { manifest, loading, error, reload } = useLibrary();
  const isFocused = useIsFocused();

  const requestedTab = route.params?.tab;
  const requestedModule = route.params?.moduleKey;
  const nonce = route.params?.nonce;

  const [tab, setTab] = useState<TabKey>(requestedTab ?? 'library');
  const [selectedModuleKey, setSelectedModuleKey] = useState<string | null>(
    requestedModule ?? null,
  );

  // Honour navigation requests (e.g. "Continue" on the celebration screen).
  useEffect(() => {
    if (requestedTab) setTab(requestedTab);
    if (requestedModule) setSelectedModuleKey(requestedModule);
  }, [nonce, requestedTab, requestedModule]);

  const modules = useMemo(() => (manifest ? flattenModules(manifest) : []), [manifest]);
  const activeModule = useMemo(
    () => modules.find((module) => module.key === selectedModuleKey) ?? modules[0] ?? null,
    [modules, selectedModuleKey],
  );

  // Android back on the Progress tab returns to the Library tab.
  // Only while Home is the focused screen, so pushed screens keep normal back behaviour.
  useEffect(() => {
    if (!isFocused || tab !== 'progress') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setTab('library');
      return true;
    });
    return () => subscription.remove();
  }, [isFocused, tab]);

  const openLesson = useCallback(
    (lesson: Lesson, moduleKey: string) => {
      navigation.navigate('Player', { lesson, moduleKey });
    },
    [navigation],
  );

  const openLessonFromProgress = useCallback(
    (lesson: Lesson) => {
      if (activeModule) openLesson(lesson, activeModule.key);
    },
    [activeModule, openLesson],
  );

  const hasManifest = !!manifest;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.brandBar}>
        <View style={styles.brandLeft}>
          <View style={styles.brandDot} />
          <Text style={styles.brandText}>Language Quest</Text>
        </View>
        <TouchableOpacity
          onPress={signOut}
          hitSlop={10}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Text style={styles.signOut}>Sign out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        {!hasManifest && loading && (
          <View style={styles.center}>
            <ActivityIndicator size="small" color={theme.colors.accent} />
            <Text style={styles.notice}>Loading lessons…</Text>
          </View>
        )}

        {!hasManifest && !loading && error && (
          <View style={styles.center}>
            <Text style={styles.errorEyebrow}>Couldn’t load</Text>
            <Text style={styles.errorMessage}>{error}</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={reload}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Try again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.textButton} onPress={signOut} hitSlop={10}>
              <Text style={styles.textButtonLabel}>Sign out</Text>
            </TouchableOpacity>
          </View>
        )}

        {hasManifest && tab === 'library' && (
          <LibraryView onOpenLesson={openLesson} focused={isFocused} />
        )}

        {hasManifest && tab === 'progress' && (
          <ProgressView
            modules={modules}
            activeModule={activeModule}
            onSelectModule={setSelectedModuleKey}
            onOpenLesson={openLessonFromProgress}
          />
        )}
      </View>

      <BottomTabs tab={tab} onChange={setTab} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  brandBar: {
    height: 46,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.accent,
  },
  brandText: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
  },
  signOut: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.accent,
  },
  body: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 32,
  },
  notice: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginTop: 12,
    textAlign: 'center',
  },
  errorEyebrow: {
    ...theme.typography.eyebrow,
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
