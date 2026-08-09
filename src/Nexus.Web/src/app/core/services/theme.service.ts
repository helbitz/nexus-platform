import { Injectable, signal, computed, effect } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly _theme = signal<ThemeMode>('light');

  readonly theme = this._theme.asReadonly();
  readonly isDark = computed(() => this._theme() === 'dark');

  constructor() {
    // Restore from localStorage or system preference
    const saved = localStorage.getItem('nexus_theme') as ThemeMode | null;
    if (saved) {
      this._theme.set(saved);
      this.applyTheme(saved);
    } else {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial = prefersDark ? 'dark' : 'light';
      this._theme.set(initial);
      this.applyTheme(initial);
    }

    // Watch for changes
    effect(() => {
      this.applyTheme(this._theme());
    });
  }

  toggle(): void {
    this._theme.update(t => t === 'light' ? 'dark' : 'light');
  }

  setTheme(theme: ThemeMode): void {
    this._theme.set(theme);
    localStorage.setItem('nexus_theme', theme);
  }

  private applyTheme(theme: ThemeMode): void {
    const body = document.body;
    if (theme === 'dark') {
      body.classList.add('dark-theme');
      body.classList.remove('light-theme');
    } else {
      body.classList.add('light-theme');
      body.classList.remove('dark-theme');
    }
  }
}
