// Clean white surfaces with one professional blue. Blue = intention (actions, focus),
// sun = what is coming, teal = kept, coral = over the line.

export const palettes = {
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    raised: '#F1F5F9',
    ink: '#0F172A',
    muted: '#64748B',
    line: '#E2E8F0',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    sun: '#B45309',
    teal: '#0F766E',
    coral: '#DC2626',
    sky: ['#1E3A8A', '#2563EB', '#3B82F6'] as const,
    onSky: '#FFFFFF',
  },
  dark: {
    background: '#0B1220',
    surface: '#111A2E',
    raised: '#1B2742',
    ink: '#F1F5F9',
    muted: '#94A3B8',
    line: '#243352',
    primary: '#60A5FA',
    onPrimary: '#0B1220',
    sun: '#FFC262',
    teal: '#3FD0BA',
    coral: '#FF8085',
    sky: ['#0B1B3B', '#173A7A', '#2563EB'] as const,
    onSky: '#F8FAFC',
  },
};

export type Palette = (typeof palettes)['light'] | (typeof palettes)['dark'];
export type Tone = 'primary' | 'sun' | 'teal' | 'coral' | 'muted' | 'ink';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
/** Containers are softer than the controls inside them. */
export const radius = { control: 12, card: 22, pill: 999 } as const;

export const categoryColors = ['#2563EB', '#0F766E', '#B45309', '#DC2626', '#7C3AED', '#1F7AC4'];
