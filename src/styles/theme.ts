export const theme = {
  colors: {
    primary: '#2E9BFF',
    primaryDark: '#1C7FDB',
    primarySoft: '#E3F1FF',
    accent: '#34C759',
    accentDark: '#1FA347',
    accentSoft: '#E4F9E9',
    // Green for TEXT on light surfaces (accent/accentDark are too light:
    // 2.2:1 / 3.3:1 on white). 6.6:1 on white, 6:1 on accentSoft.
    accentInk: '#14692E',
    gold: '#FFC93C',
    goldDark: '#E0A518',
    goldSoft: '#FFF3D6',
    bg: '#FAFBF7',
    surface: '#FFFFFF',
    border: '#E9EDE3',
    // Kept dark (same as `text`) since many existing components still read
    // this for text/icon color, not just borders — recolor-safe. New
    // components should prefer shadow for depth over a visible border; use
    // `border` (soft light) only where a hairline is genuinely wanted.
    outline: '#16161D',
    dark: '#16232B',
    darkSoft: '#22323C',
    text: '#16161D',
    // Darkened from #8B93A0 (3.1:1 on white) to clear WCAG AA 4.5:1 for the
    // 12–13px meta text that uses it (4.9:1 on surface, 4.7:1 on bg).
    textMuted: '#6A7280',
    success: '#34C759',
    error: '#E5383B',
  },
  radius: {
    sm: '16px',
    md: '24px',
    lg: '36px',
    pill: '999px',
  },
  shadow: {
    card: '0 10px 24px rgba(22, 22, 29, 0.07)',
    cardSm: '0 6px 16px rgba(22, 22, 29, 0.06)',
    dark: '0 14px 26px rgba(22, 35, 43, 0.28)',
    glowPrimary: '0 10px 24px rgba(46, 155, 255, 0.35)',
    glowAccent: '0 10px 24px rgba(52, 199, 89, 0.32)',
    glowGold: '0 10px 24px rgba(255, 201, 60, 0.35)',
  },
  fonts: {
    // Jua: a rounded-terminal Korean display face, there for the soft,
    // bubbly feel. It ships a single weight, so GlobalStyle turns off
    // synthesized bold (the faux-bold smear it would otherwise get).
    heading: "'Jua', 'Gothic A1', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif",
    body: "'Gothic A1', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Segoe UI', sans-serif",
  },
  // A single deliberate type scale — every heading/label in the app should
  // pull from here instead of an ad-hoc px value, so hierarchy reads as one
  // designed system (Toss-style) rather than each screen inventing its own.
  fontSize: {
    caption: '12px', // meta text, timestamps, helper notes
    label: '13px', // nav items, small pills/badges
    body: '15px', // default running text
    bodyLg: '17px', // emphasized body / inputs
    title: '20px', // section/page titles
    heading: '26px', // card-level headline (word prompt, level number on small screens)
    display: 'clamp(32px, 8vw, 44px)', // hero wordmark, big page titles
    displayLg: 'clamp(40px, 10vw, 60px)', // full-bleed hero moments (Home)
  },
  space: {
    xs: '6px',
    sm: '10px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
} as const

export type AppTheme = typeof theme
