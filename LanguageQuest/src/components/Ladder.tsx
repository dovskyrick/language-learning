import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Lesson } from '../types';
import { lessonName, lessonNumber } from '../utils/library';
import { theme } from '../theme';

const STEP_Y = 76;
const PAD_TOP = 74;
const PAD_BOTTOM = 28;
const NODE = 38;
const TOKEN = 46;
const HOP = 9;
/** Token centre sits just above the node so the level number stays visible. */
const TOKEN_OFFSET_Y = -(NODE / 2 + TOKEN / 2 - 6);

interface LadderProps {
  lessons: Lesson[];
  /** Final number of completed lessons in this module. */
  completedCount: number;
  /** Number of lessons currently drawn as completed (lags behind during the climb). */
  filledCount?: number;
  /** When set, the piece climbs from this level to completedCount after layout. */
  animateFrom?: number;
  onAnimationEnd?: () => void;
  /**
   * The one lesson rung that is currently available (1-based). Only that rung
   * can be tapped when onSelectLesson is provided. Omit to lock every rung.
   */
  nextLevel?: number;
  onSelectLesson?: (lesson: Lesson) => void;
  /** Makes the chess knight tappable, e.g. to start the next lesson. */
  onPressToken?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Minimalist zigzag ladder. Level 0 (start) is at the bottom and lessons climb
 * upwards, alternating left and right. The chess piece follows the zigzag path
 * when `animateFrom` is supplied.
 */
export default function Ladder({
  lessons,
  completedCount,
  filledCount,
  animateFrom,
  onAnimationEnd,
  nextLevel,
  onSelectLesson,
  onPressToken,
  style,
}: LadderProps) {
  const total = lessons.length;
  const filled = filledCount ?? completedCount;
  const shouldAnimate = animateFrom !== undefined && animateFrom !== completedCount;

  const [width, setWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const startedRef = useRef(false);
  const onAnimationEndRef = useRef(onAnimationEnd);
  onAnimationEndRef.current = onAnimationEnd;

  const piece = useRef(new Animated.Value(shouldAnimate ? animateFrom! : completedCount)).current;
  const hop = useRef(new Animated.Value(0)).current;

  // Geometry is independent of width except for the two columns.
  const layoutWidth = width > 0 ? width : 320;
  const leftX = Math.max(72, Math.round(layoutWidth * 0.28));
  const rightX = layoutWidth - leftX;
  const levels = Math.max(total, 1) + 1;

  const xs = useMemo(
    () => Array.from({ length: levels }, (_, i) => (i % 2 === 0 ? leftX : rightX)),
    [levels, leftX, rightX],
  );
  const ys = useMemo(
    () => Array.from({ length: levels }, (_, i) => PAD_TOP + (total - i) * STEP_Y),
    [levels, total],
  );
  const contentHeight = PAD_TOP + total * STEP_Y + PAD_BOTTOM;

  const yAt = (level: number) => PAD_TOP + (total - level) * STEP_Y;

  // Start the climb once we know the real width.
  useEffect(() => {
    if (!width || total === 0) return;
    if (!shouldAnimate) {
      piece.setValue(completedCount);
      hop.setValue(0);
      return;
    }
    if (startedRef.current) return;
    piece.setValue(animateFrom!);
    hop.setValue(0);

    const steps = Math.abs(completedCount - animateFrom!);
    const duration = Math.min(1800, 700 + (steps - 1) * 260);
    const timer = setTimeout(() => {
      if (startedRef.current) return;
      startedRef.current = true;
      Animated.parallel([
        Animated.timing(piece, {
          toValue: completedCount,
          duration,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.sequence([
          Animated.timing(hop, {
            toValue: 1,
            duration: duration / 2,
            easing: Easing.out(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.timing(hop, {
            toValue: 0,
            duration: duration / 2,
            easing: Easing.in(Easing.quad),
            useNativeDriver: false,
          }),
        ]),
      ]).start(({ finished }) => {
        if (finished) onAnimationEndRef.current?.();
      });
    }, 550);

    return () => clearTimeout(timer);
  }, [width, total, shouldAnimate, animateFrom, completedCount, piece, hop]);

  // Keep the piece (or the whole move) centred in the scroll viewport.
  const focusLevel = animateFrom !== undefined ? (animateFrom + completedCount) / 2 : completedCount;
  useEffect(() => {
    if (!width || !viewportHeight || total === 0) return;
    const clampedFocus = Math.max(0, Math.min(total, focusLevel));
    const tokenCenterY = yAt(clampedFocus) + TOKEN_OFFSET_Y;
    const maxScroll = Math.max(0, contentHeight - viewportHeight);
    const targetY = Math.max(0, Math.min(maxScroll, tokenCenterY - viewportHeight / 2));
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: targetY, animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [width, viewportHeight, total, focusLevel, contentHeight]);

  if (total === 0) return null;

  const inputRange = xs.map((_, i) => i);
  const translateX = piece.interpolate({
    inputRange,
    outputRange: xs.map((x) => x - TOKEN / 2),
    extrapolate: 'clamp',
  });
  const translateY = Animated.add(
    piece.interpolate({
      inputRange,
      outputRange: ys.map((y) => y + TOKEN_OFFSET_Y - TOKEN / 2),
      extrapolate: 'clamp',
    }),
    hop.interpolate({ inputRange: [0, 1], outputRange: [0, -HOP] }),
  );
  const scale = hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  const rotate = hop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-6deg'] });

  const handleRootLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - width) > 0.5) setWidth(nextWidth);
  };

  const handleScrollLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    if (nextHeight > 0 && Math.abs(nextHeight - viewportHeight) > 0.5) {
      setViewportHeight(nextHeight);
    }
  };

  return (
    <View style={[styles.root, style]} onLayout={handleRootLayout}>
      {width > 0 && (
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          onLayout={handleScrollLayout}
          contentContainerStyle={{ height: contentHeight }}
        >
          <View style={{ width, height: contentHeight }}>
            {/* Diagonal connectors between consecutive levels */}
            {Array.from({ length: total }, (_, i) => {
              const x1 = xs[i];
              const y1 = ys[i];
              const x2 = xs[i + 1];
              const y2 = ys[i + 1];
              const dx = x2 - x1;
              const dy = y2 - y1;
              const length = Math.hypot(dx, dy);
              const angle = Math.atan2(dy, dx);
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;
              const reached = i < filled;
              return (
                <View
                  key={`connector-${i}`}
                  style={[
                    styles.connector,
                    reached && styles.connectorReached,
                    {
                      width: length,
                      left: midX - length / 2,
                      top: midY - 2,
                      transform: [{ rotate: `${angle}rad` }],
                    },
                  ]}
                />
              );
            })}

            {/* Start base */}
            <View style={[styles.startNode, { left: xs[0] - 9, top: ys[0] - 9 }]}>
              <View style={styles.startNodeCore} />
            </View>
            <Text style={[styles.startLabel, { left: xs[0] + 18, top: ys[0] - 7 }]}>START</Text>

            {/* Lesson levels */}
            {lessons.map((lesson, index) => {
              const level = index + 1;
              const completed = level <= filled;
              // While climbing, highlight the landing rung; otherwise highlight the next rung.
              const targetLevel =
                animateFrom !== undefined
                  ? completedCount
                  : nextLevel ?? Math.min(completedCount + 1, total);
              const current = level === targetLevel;
              // Only the single next rung is available; everything else is locked.
              const canOpen = !!onSelectLesson && nextLevel !== undefined && level === nextLevel;
              const number = lessonNumber(lesson, index);
              return (
                <TouchableOpacity
                  key={lesson.id}
                  disabled={!canOpen}
                  onPress={() => onSelectLesson?.(lesson)}
                  activeOpacity={0.6}
                  hitSlop={canOpen ? 8 : undefined}
                  accessibilityRole={canOpen ? 'button' : undefined}
                  accessibilityLabel={`Lesson ${number} · ${lessonName(lesson)}${
                    completed ? ', completed' : canOpen ? '' : ', locked'
                  }`}
                  style={[
                    styles.node,
                    { left: xs[level] - NODE / 2, top: ys[level] - NODE / 2 },
                    current && !completed && styles.nodeCurrent,
                    completed && styles.nodeCompleted,
                  ]}
                >
                  <Text
                    style={[
                      styles.nodeNumber,
                      current && !completed && styles.nodeNumberCurrent,
                      completed && styles.nodeNumberCompleted,
                    ]}
                    numberOfLines={1}
                  >
                    {number}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* The chess piece */}
            <Animated.View
              style={[
                styles.token,
                {
                  transform: [
                    { translateX },
                    { translateY },
                    { scale },
                    { rotate },
                  ],
                },
              ]}
              accessibilityLabel={onPressToken ? undefined : `Level ${completedCount} of ${total}`}
            >
              {onPressToken ? (
                <TouchableOpacity
                  style={styles.tokenTouch}
                  onPress={onPressToken}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={`Listen to the next lesson, step ${completedCount + 1} of ${total}`}
                >
                  <Text style={styles.tokenGlyph}>♞</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.tokenGlyph}>♞</Text>
              )}
            </Animated.View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  connector: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.line,
  },
  connectorReached: {
    backgroundColor: theme.colors.accent,
  },
  startNode: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startNodeCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.background,
  },
  startLabel: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: theme.colors.muted,
  },
  node: {
    position: 'absolute',
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.line,
  },
  nodeCurrent: {
    borderWidth: 2,
    borderColor: theme.colors.accent,
  },
  nodeCompleted: {
    backgroundColor: theme.colors.accent,
    borderWidth: 1,
    borderColor: theme.colors.accent,
  },
  nodeNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.muted,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  nodeNumberCurrent: {
    color: theme.colors.accent,
  },
  nodeNumberCompleted: {
    color: theme.colors.surface,
  },
  token: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: TOKEN,
    height: TOKEN,
    borderRadius: TOKEN / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFDF8',
    borderWidth: 1.5,
    borderColor: theme.colors.gold,
    shadowColor: '#171715',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  tokenTouch: {
    width: TOKEN,
    height: TOKEN,
    borderRadius: TOKEN / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenGlyph: {
    fontSize: 27,
    lineHeight: 32,
    color: theme.colors.ink,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
