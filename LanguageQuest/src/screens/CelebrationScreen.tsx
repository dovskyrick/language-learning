import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useIsFocused } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import Ladder from '../components/Ladder';
import { useLibrary } from '../state/LibraryContext';
import { Lesson } from '../types';
import { findModule } from '../utils/library';
import { theme } from '../theme';

type CelebrationNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Celebration'>;
type CelebrationRouteProp = RouteProp<RootStackParamList, 'Celebration'>;

interface CelebrationScreenProps {
  navigation: CelebrationNavigationProp;
  route: CelebrationRouteProp;
}

/**
 * Shown when a lesson finishes: the chess piece climbs one rung of the ladder
 * first, then the "Well done!" panel slides in with Continue / Share.
 */
export default function CelebrationScreen({ navigation, route }: CelebrationScreenProps) {
  const { manifest } = useLibrary();
  const { moduleKey } = route.params;
  const isFocused = useIsFocused();

  const goToProgress = useCallback(() => {
    // popTo (not navigate) so the celebration is removed and Home stays the root.
    navigation.popTo('Home', {
      tab: 'progress',
      moduleKey,
      nonce: Date.now(),
    });
  }, [navigation, moduleKey]);

  useEffect(() => {
    if (!isFocused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goToProgress();
      return true;
    });
    return () => subscription.remove();
  }, [isFocused, goToProgress]);

  if (!manifest) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="small" color={theme.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const mod = findModule(manifest, moduleKey);

  return (
    <CelebrationContent
      lessons={mod?.lessons ?? []}
      previousCount={route.params.previousCount}
      newCount={route.params.newCount}
      lessonTitle={route.params.lessonTitle}
      onContinue={goToProgress}
    />
  );
}

interface CelebrationContentProps {
  lessons: Lesson[];
  previousCount: number;
  newCount: number;
  lessonTitle: string;
  onContinue: () => void;
}

function CelebrationContent({
  lessons,
  previousCount,
  newCount,
  lessonTitle,
  onContinue,
}: CelebrationContentProps) {
  const total = lessons.length;
  const shouldAnimate = previousCount !== newCount && total > 0;
  const [animationDone, setAnimationDone] = useState(!shouldAnimate);
  const reveal = useRef(new Animated.Value(shouldAnimate ? 0 : 1)).current;

  useEffect(() => {
    if (!animationDone) return;
    Animated.timing(reveal, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [animationDone, reveal]);

  const reachedTop = total > 0 && newCount >= total;
  let body = `You finished ${lessonTitle}.`;
  if (total > 0 && previousCount !== newCount) {
    body = reachedTop
      ? `You finished ${lessonTitle} and reached the top of the ladder — every step complete.`
      : `You finished ${lessonTitle}. Your knight climbed to step ${newCount} of ${total}.`;
  } else if (total > 0) {
    body = `You finished ${lessonTitle} again. Your knight is still at step ${Math.min(newCount, total)} of ${total}.`;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onContinue}
          activeOpacity={0.6}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={styles.closeGlyph}>×</Text>
        </TouchableOpacity>
        <Text style={styles.eyebrow}>Lesson complete</Text>
      </View>

      <View style={styles.ladderWrap}>
        <Ladder
          lessons={lessons}
          completedCount={newCount}
          filledCount={animationDone ? newCount : previousCount}
          animateFrom={shouldAnimate ? previousCount : undefined}
          onAnimationEnd={() => setAnimationDone(true)}
        />
      </View>

      {animationDone && (
        <Animated.View
          style={[
            styles.panel,
            {
              opacity: reveal,
              transform: [
                {
                  translateY: reveal.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.panelEyebrow}>Well done</Text>
          <Text style={styles.panelTitle}>Well done!</Text>
          <Text style={styles.panelBody}>{body}</Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onContinue}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Continue"
          >
            <Text style={styles.primaryButtonText}>Continue</Text>
          </TouchableOpacity>

          {/* Placeholder for now: the share sheet comes in a later version. */}
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => {}}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Share on social media"
          >
            <Text style={styles.secondaryButtonText}>↗  Share on social media</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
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
  },
  topBar: {
    height: 56,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  closeButton: {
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
  closeGlyph: {
    fontSize: 26,
    lineHeight: 28,
    color: theme.colors.ink,
    marginTop: -2,
  },
  eyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
  },
  ladderWrap: {
    flex: 1,
  },
  panel: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 18,
    shadowColor: '#171715',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  panelEyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
    marginBottom: 6,
  },
  panelTitle: {
    ...theme.typography.title,
    fontSize: 30,
    lineHeight: 36,
    color: theme.colors.ink,
  },
  panelBody: {
    ...theme.typography.body,
    fontSize: 15,
    lineHeight: 21,
    color: theme.colors.muted,
    marginTop: 8,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: theme.colors.ink,
    borderRadius: theme.radii.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  secondaryButton: {
    marginTop: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.background,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: theme.colors.ink,
    fontSize: 15,
    fontWeight: '600',
  },
});
