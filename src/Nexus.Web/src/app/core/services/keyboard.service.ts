import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from './theme.service';

@Injectable({ providedIn: 'root' })
export class KeyboardService {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private enabled = true;

  /**
   * Initialize keyboard shortcuts.
   * Call this in a component constructor or ngOnInit if you want
   * component-specific behavior. Global shortcuts are always active.
   */
  init(): void {
    // Global keyboard shortcuts are handled automatically
  }

  /**
   * Enable or disable all keyboard shortcuts
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Global keyboard shortcut listener
   * - Ctrl/Cmd+K: Focus search
   * - Ctrl/Cmd+B: Toggle sidebar
   * - Ctrl/Cmd+D: Toggle dark mode
   * - ?: Show help
   */
  setupGlobalShortcuts(): void {
    document.addEventListener('keydown', this.handleKeydown.bind(this));
  }

  private handleKeydown(event: KeyboardEvent): void {
    if (!this.enabled) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return; // Don't trigger shortcuts when typing
    }

    // Ctrl/Cmd + K: Focus search
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      event.preventDefault();
      this.focusSearch();
      return;
    }

    // Ctrl/Cmd + B: Toggle sidebar
    if ((event.ctrlKey || event.metaKey) && event.key === 'b') {
      event.preventDefault();
      this.toggleSidebar();
      return;
    }

    // Ctrl/Cmd + D: Toggle dark mode
    if ((event.ctrlKey || event.metaKey) && event.key === 'd') {
      event.preventDefault();
      this.themeService.toggle();
      return;
    }

    // ?: Show help
    if (event.key === '?' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      this.showHelp();
      return;
    }

    // Escape: Close modals
    if (event.key === 'Escape') {
      this.closeModals();
    }
  }

  private focusSearch(): void {
    const event = new CustomEvent('focusSearch');
    window.dispatchEvent(event);
  }

  private toggleSidebar(): void {
    const event = new CustomEvent('sidebarToggle');
    window.dispatchEvent(event);
  }

  private showHelp(): void {
    const help = [
      'Keyboard Shortcuts:',
      '  Ctrl+K / Cmd+K    Focus search',
      '  Ctrl+B / Cmd+B    Toggle sidebar',
      '  Ctrl+D / Cmd+D    Toggle dark mode',
      '  Esc              Close modals',
      '  ?                Show this help',
    ].join('\n');
    alert(help);
  }

  private closeModals(): void {
    const event = new CustomEvent('closeModals');
    window.dispatchEvent(event);
  }
}
