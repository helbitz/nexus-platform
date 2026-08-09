import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="language-switcher" [class.open]="isOpen()">
      <button class="lang-btn" (click)="toggle()" aria-label="Switch language" [attr.aria-expanded]="isOpen()">
        <i class="pi pi-globe" aria-hidden="true"></i>
        <span class="lang-code">{{ currentLang | uppercase }}</span>
        <i class="pi pi-chevron-down" aria-hidden="true"></i>
      </button>
      
      <div class="lang-dropdown" role="menu">
        <button 
          class="lang-option"
          [class.active]="currentLang === 'en'"
          (click)="switchTo('en')"
          role="menuitem">
          English
        </button>
        <button 
          class="lang-option"
          [class.active]="currentLang === 'es'"
          (click)="switchTo('es')"
          role="menuitem">
          Español
        </button>
      </div>
    </div>
  `,
  styleUrls: ['./language-switcher.component.scss'],
})
export class LanguageSwitcherComponent {
  private readonly translation = inject(TranslationService);
  isOpen = signal(false);

  get currentLang(): string {
    return this.translation.currentLang();
  }

  toggle(): void {
    this.isOpen.set(!this.isOpen());
  }

  switchTo(lang: 'en' | 'es'): void {
    this.translation.switchLanguage(lang);
    this.isOpen.set(false);
  }
}
