import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme';

export type TabKey = 'library' | 'progress';

const TABS: Array<{ key: TabKey; label: string; glyph: string }> = [
  { key: 'library', label: 'Library', glyph: '☰' },
  { key: 'progress', label: 'Progress', glyph: '♞' },
];

interface BottomTabsProps {
  tab: TabKey;
  onChange: (tab: TabKey) => void;
}

export default function BottomTabs({ tab, onChange }: BottomTabsProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {TABS.map((item) => {
        const active = item.key === tab;
        return (
          <TouchableOpacity
            key={item.key}
            style={styles.tab}
            onPress={() => onChange(item.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
          >
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Text style={[styles.glyph, active && styles.glyphActive]}>{item.glyph}</Text>
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.line,
    backgroundColor: theme.colors.background,
    paddingTop: 8,
    paddingHorizontal: 24,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  iconWrap: {
    width: 56,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: theme.colors.accentSoft,
  },
  glyph: {
    fontSize: 19,
    lineHeight: 23,
    color: theme.colors.muted,
    includeFontPadding: false,
  },
  glyphActive: {
    color: theme.colors.accent,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: theme.colors.muted,
  },
  labelActive: {
    color: theme.colors.accent,
  },
});
