// "Dawn and dusk": the app is about the shape of a day, so the palette is the sky across it.
// Iris = intention (actions, focus), sun = what is coming, teal = kept, coral = over the line.

export const palettes = {
  light: {
    background: '#F3F4FA',
    surface: '#FFFFFF',
    raised: '#E9EBF6',
    ink: '#1B1E3C',
    muted: '#5F6385',
    line: '#E0E2EF',
    primary: '#4648E0',
    onPrimary: '#FFFFFF',
    sun: '#C77D0A',
    teal: '#0C8573',
    coral: '#CF3339',
    sky: ['#2B2D77', '#4B4DED', '#8A6BE8'] as const,
    onSky: '#FFFFFF',
  },
  dark: {
    background: '#12142B',
    surface: '#1C1F3D',
    raised: '#272B52',
    ink: '#EEF0FF',
    muted: '#A6AACC',
    line: '#2F3360',
    primary: '#8E90FF',
    onPrimary: '#12142B',
    sun: '#FFC262',
    teal: '#3FD0BA',
    coral: '#FF8085',
    sky: ['#0E1030', '#25276A', '#4A3A8C'] as const,
    onSky: '#F4F5FF',
  },
};

export type Palette = (typeof palettes)['light'] | (typeof palettes)['dark'];
export type Tone = 'primary' | 'sun' | 'teal' | 'coral' | 'muted' | 'ink';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
/** Containers are softer than the controls inside them. */
export const radius = { control: 12, card: 22, pill: 999 } as const;

export const categoryColors = ['#4648E0', '#0C8573', '#C77D0A', '#CF3339', '#8A4FD3', '#1F7AC4'];
