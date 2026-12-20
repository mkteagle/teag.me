import { Platform } from 'react-native';

export const colors = {
  accent: '#F4C430',
  accentInk: '#705400',
  accentSoft: '#FFF1C4',
  orange: '#A33E2F',
  verdantGreen: '#298251',
  phoneBody: '#FAF8F3',
  sheet: '#FFFDFA',
  sheetBorder: '#DAD3C9',
  chip: '#F2EEE6',
  chipBorder: '#DAD3C9',
  page: '#E8E6E0',
  ink: '#212B32',
  pureWhite: '#FFFFFF',
  camera: '#182125',
  grabber: '#B8AEA0',
  muted: '#555B5F',
  mutedCool: '#555B5F',
  mutedLabel: '#555B5F',
  faint: '#66645D',
  scrim: 'rgba(24,33,37,0.68)',
} as const;

export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
