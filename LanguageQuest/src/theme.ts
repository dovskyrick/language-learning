export const theme = {
  colors: {
    background: '#F6F4EF',
    surface: '#FFFFFF',
    ink: '#171715',
    muted: '#6F6B61',
    faint: '#A6A195',
    line: '#E4E0D6',
    accent: '#2E5B4E',
    accentSoft: '#E7EEE9',
    gold: '#B07D2B',
    goldSoft: '#F4E8D2',
    danger: '#B3442F',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radii: {
    sm: 10,
    md: 14,
    lg: 20,
    pill: 999,
  },
  typography: {
    eyebrow: {
      fontSize: 11,
      fontWeight: '700' as const,
      letterSpacing: 1.6,
      textTransform: 'uppercase' as const,
    },
    title: {
      fontSize: 32,
      fontWeight: '700' as const,
      letterSpacing: -0.8,
      lineHeight: 38,
    },
    body: {
      fontSize: 16,
      lineHeight: 22,
    },
    caption: {
      fontSize: 13,
      lineHeight: 18,
    },
  },
} as const;
