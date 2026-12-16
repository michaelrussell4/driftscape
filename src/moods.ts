import type { MoodId, MoodTheme } from './types';

export const MOODS: Record<MoodId, MoodTheme> = {
  natural: {
    id: 'natural',
    name: 'Natural',
    overlayColor: 'rgba(0, 0, 0, 0)',
    overlayComposite: 'source-over',
    overlayAlpha: 0,
    hudBg: 'rgba(12, 18, 32, 0.72)',
    hudBorder: 'rgba(148, 163, 184, 0.22)',
    hudAccent: '#7dd3fc'
  },
  golden: {
    id: 'golden',
    name: 'Golden',
    overlayColor: '#f59e0b',
    overlayComposite: 'soft-light',
    overlayAlpha: 0.26,
    hudBg: 'rgba(28, 19, 12, 0.74)',
    hudBorder: 'rgba(251, 191, 36, 0.26)',
    hudAccent: '#fcd34d'
  },
  moonlit: {
    id: 'moonlit',
    name: 'Moonlit',
    overlayColor: '#1d4ed8',
    overlayComposite: 'multiply',
    overlayAlpha: 0.24,
    hudBg: 'rgba(10, 16, 36, 0.76)',
    hudBorder: 'rgba(147, 197, 253, 0.25)',
    hudAccent: '#93c5fd'
  },
  nordic: {
    id: 'nordic',
    name: 'Nordic',
    overlayColor: '#94a3b8',
    overlayComposite: 'soft-light',
    overlayAlpha: 0.22,
    hudBg: 'rgba(15, 23, 36, 0.72)',
    hudBorder: 'rgba(203, 213, 225, 0.24)',
    hudAccent: '#cbd5e1'
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    overlayColor: '#a855f7',
    overlayComposite: 'soft-light',
    overlayAlpha: 0.24,
    hudBg: 'rgba(22, 13, 34, 0.75)',
    hudBorder: 'rgba(192, 132, 252, 0.26)',
    hudAccent: '#d8b4fe'
  }
};
