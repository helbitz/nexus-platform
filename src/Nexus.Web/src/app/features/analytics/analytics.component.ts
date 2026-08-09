import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="analytics-page">
      <div class="page-header">
        <h1>Analytics Dashboard</h1>
        <p class="subtitle">Business intelligence and performance metrics</p>
      </div>

      <div class="card">
        <p style="padding: 2rem; text-align: center; color: #94a3b8;">
          <i class="pi pi-chart-bar" style="font-size: 3rem; display: block; margin-bottom: 1rem;"></i>
          Analytics dashboard coming soon. Connect to your analytics API endpoint.
        </p>
      </div>
    </div>
  `,
  styleUrls: ['./analytics.component.scss'],
})
export class AnalyticsComponent {}
