import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';

export type SupportedLanguages = 'en' | 'es';

export interface TranslationFiles {
  [key: string]: Record<string, any>;
}

@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly http = inject(HttpClient);
  private readonly _currentLang = signal<SupportedLanguages>('en');
  private readonly _translations = signal<TranslationFiles>({});
  private readonly _loading = signal(false);

  readonly currentLang = this._currentLang.asReadonly();
  readonly isLoading = this._loading.asReadonly();

  readonly isReady = computed(() => {
    const t = this._translations();
    return this._currentLang() !== null && Object.keys(t).length > 0;
  });

  constructor() {
    this.loadLanguage(this._currentLang());
  }

  loadLanguage(lang: SupportedLanguages): void {
    this._loading.set(true);
    this._currentLang.set(lang);

    this.http
      .get(`/assets/i18n/${lang}.json`)
      .pipe(
        catchError(() => of({})),
      )
      .subscribe({
        next: (translations) => {
          this._translations.update((current) => ({
            ...current,
            [lang]: translations,
          }));
          this._loading.set(false);
        },
        error: () => {
          this._loading.set(false);
        },
      });
  }

  get(key: string, params?: Record<string, string | number>): string {
    const translations = this._translations();
    const lang = this._currentLang();
    const langTranslations = translations[lang];

    if (!langTranslations) {
      return key;
    }

    let value: any = key.split('.').reduce((obj, k) => obj?.[k], langTranslations);

    if (typeof value !== 'string') {
      return key;
    }

    // Replace params: {{param}} -> value
    if (params) {
      Object.keys(params).forEach((param) => {
        value = value.replace(new RegExp(`{{${param}}}`, 'g'), String(params[param]));
      });
    }

    return value;
  }

  switchLanguage(lang: SupportedLanguages): void {
    if (lang !== this._currentLang()) {
      this.loadLanguage(lang);
    }
  }

  getAvailableLanguages(): SupportedLanguages[] {
    return ['en', 'es'];
  }

  getLanguageLabel(lang: SupportedLanguages): string {
    const labels: Record<SupportedLanguages, string> = {
      en: 'English',
      es: 'Español',
    };
    return labels[lang];
  }
}
