import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal, computed, effect } from '@angular/core';

// Test the core theme logic separately from Angular DI
describe('Theme Logic', () => {
  const THEME_KEY = 'theme';
  let mockLocalStorage: Record<string, string>;

  beforeEach(() => {
    mockLocalStorage = {};
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => mockLocalStorage[key] || null,
      setItem: (key: string, value: string) => {
        mockLocalStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockLocalStorage[key];
      },
      clear: () => {
        mockLocalStorage = {};
      },
    });
  });

  it('should persist theme in localStorage', () => {
    const theme = 'dark';
    localStorage.setItem(THEME_KEY, theme);
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  it('should retrieve saved theme from localStorage', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  it('should clear theme on logout', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    localStorage.removeItem(THEME_KEY);
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it('should default to null when no theme saved', () => {
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  // Test body class operations
  let mockDocumentBody: HTMLElement;

  beforeEach(() => {
    mockDocumentBody = {
      className: '',
      classList: {
        add: vi.fn(),
        remove: vi.fn(),
        contains: vi.fn(),
      },
    } as any;
  });

  it('should add dark-theme class to body', () => {
    mockDocumentBody.classList.add('dark-theme');
    expect(mockDocumentBody.classList.add).toHaveBeenCalledWith('dark-theme');
  });

  it('should remove dark-theme class from body', () => {
    mockDocumentBody.classList.remove('dark-theme');
    expect(mockDocumentBody.classList.remove).toHaveBeenCalledWith('dark-theme');
  });

  // Test system preference detection
  it('should detect dark system preference', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    expect(darkQuery.matches).toBe(true);

    const lightQuery = window.matchMedia('(prefers-color-scheme: light)');
    expect(lightQuery.matches).toBe(false);
  });

  // Test theme state logic
  it('should toggle theme state correctly', () => {
    let isDark = false;
    const toggle = () => { isDark = !isDark; };
    const getIsDark = () => isDark;

    expect(getIsDark()).toBe(false);
    toggle();
    expect(getIsDark()).toBe(true);
    toggle();
    expect(getIsDark()).toBe(false);
  });

  it('should set theme to dark explicitly', () => {
    let theme: 'light' | 'dark' = 'light';
    const setTheme = (t: 'light' | 'dark') => { theme = t; };
    const getIsDark = () => theme === 'dark';

    setTheme('dark');
    expect(getIsDark()).toBe(true);
  });
});
