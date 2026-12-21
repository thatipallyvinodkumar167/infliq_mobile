export type ThemeMode = 'light' | 'dark' | 'system';

export interface InfliqTheme {
  isDark: boolean;
  colors: {
    // Surfaces (exact Figma Mobile-Light & Mobile-Dark tokens)
    surfaceDefault: string;
    surfaceSubtle: string;
    surfaceCard: string;
    surfaceElevated: string;
    // Borders
    borderDefault: string;
    borderSubtle: string;
    // Text
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    textOnPrimary: string;
    // Brand
    primary: string;
    primaryPressed: string;
    brandGradient: readonly [string, string];
    heroGradient: readonly [string, string];
    accentCyan: string;
    accentLime: string;
    // Semantic
    success: string;
    danger: string;
    warning: string;
  };
  radius: {
    sm: number;
    button: number;
    input: number;
    card: number;
    logo: number;
    full: number;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
}

const sharedRadii = {
  sm: 8,
  button: 10,
  input: 15,
  card: 32,
  logo: 30,
  full: 9999,
};

const sharedSpacing = {
  xs: 4,
  sm: 8,
  md: 13,
  lg: 20,
  xl: 28,
};

export const lightTheme: InfliqTheme = {
  isDark: false,
  colors: {
    surfaceDefault: '#FFFFFF',
    surfaceSubtle: '#F9FAFB',
    surfaceCard: '#FFFFFF',
    surfaceElevated: '#F3F4F6',
    borderDefault: '#D0D5DD',
    borderSubtle: '#EAECF0',
    textPrimary: '#101828',
    textSecondary: '#667085',
    textMuted: '#98A2B3',
    textOnPrimary: '#FFFFFF',
    primary: '#5F03FF',
    primaryPressed: '#4B02CC',
    brandGradient: ['#13197D', '#5D25B4'] as const,
    heroGradient: ['#001487', '#7040BD'] as const,
    accentCyan: '#00B2FF',
    accentLime: '#EAFF00',
    success: '#12B76A',
    danger: '#F04438',
    warning: '#F79009',
  },
  radius: sharedRadii,
  spacing: sharedSpacing,
};

export const darkTheme: InfliqTheme = {
  isDark: true,
  colors: {
    surfaceDefault: '#0B0F1A',
    surfaceSubtle: '#111827',
    surfaceCard: '#111827',
    surfaceElevated: '#1F2937',
    borderDefault: '#374151',
    borderSubtle: '#1F2937',
    textPrimary: '#F8FAFC',
    textSecondary: '#9CA3AF',
    textMuted: '#6B7280',
    textOnPrimary: '#FFFFFF',
    primary: '#5F03FF',
    primaryPressed: '#7526FF',
    brandGradient: ['#13197D', '#5D25B4'] as const,
    heroGradient: ['#001487', '#5D25B4'] as const,
    accentCyan: '#00B2FF',
    accentLime: '#EAFF00',
    success: '#32D583',
    danger: '#F97066',
    warning: '#FDB022',
  },
  radius: sharedRadii,
  spacing: sharedSpacing,
};
