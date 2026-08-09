import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="settings-page">
      <div class="page-header">
        <h1>Settings</h1>
        <p class="subtitle">Platform configuration and user preferences</p>
      </div>

      <div class="card">
        <h2>Appearance</h2>
        <div class="form-group">
          <label>Theme</label>
          <select (change)="changeTheme($event)">
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent {
  public readonly themeService = inject(ThemeService);

  changeTheme(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.themeService.setTheme(select.value as any);
  }
}
