import { providePrimeNG } from 'primeng/config';
import { ThemeOptions } from '@primeuix/styled';

// Lara theme preset definition for Nexus Platform
const laraPreset = {
  primitive: {
    borderRadius: {
      none: '0',
      xs: '2px',
      sm: '4px',
      default: '6px',
      md: '8px',
      lg: '12px',
      xl: '16px',
      full: '9999px',
    },
    colorScheme: {
      dark: {
        primary: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78afe',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d93',
          950: '#2e1065',
        },
      },
    },
  },
} as any;

export function providePrimeNGConfig() {
  return providePrimeNG({
    ripple: true,
    unstyled: false,
    theme: {
      preset: laraPreset,
      options: {
        darkModeSelector: '.dark-theme',
        cssVariables: true,
      } as ThemeOptions,
    },
    pt: {
      button: {
        styleClass: 'btn',
      },
    },
  } as any);
}
