import { Dimensions, Platform } from 'react-native';

/**
 * All INFLIQ Figma mobile frames are 430 × 932.
 * `fx(n)` converts a Figma pixel value to the current screen so every screen
 * keeps the exact Figma proportions on any phone width.
 */
export const FIGMA_WIDTH = 430;
export const FIGMA_HEIGHT = 932;

const getScreenWidth = () => {
  const { width } = Dimensions.get('window');
  // On web/desktop, cap at the Figma width so the layout does not blow up.
  return Platform.OS === 'web' ? Math.min(width, FIGMA_WIDTH) : width;
};

export const SCREEN_WIDTH = getScreenWidth();
export const FIGMA_SCALE = SCREEN_WIDTH / FIGMA_WIDTH;

export const fx = (n: number) => Math.round(n * FIGMA_SCALE * 100) / 100;

/** Percentage of the frame width, as a string for left/right styles. */
export const pctX = (n: number) => `${(n / FIGMA_WIDTH) * 100}%` as const;
