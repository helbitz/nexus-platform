import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="stat-card" [class.trend-up]="trend === 'up'" 
         [class.trend-down]="trend === 'down'" [class.trend-neutral]="trend === 'neutral'">
      <div class="stat-card-header">
        <div class="stat-icon">
          <i class="pi" [ngClass]="icon"></i>
        </div>
        <span class="stat-value">{{ value }}</span>
      </div>
      <div class="stat-card-footer">
        <span class="stat-title">{{ title }}</span>
        <span class="stat-change" *ngIf="change">
          <i class="pi" [class.pi-arrow-up]="trend === 'up'"
             [class.pi-arrow-down]="trend === 'down'"
             [class.pi-minus]="trend === 'neutral'"></i>
          {{ change }}
        </span>
      </div>
    </div>
  `,
  styleUrls: ['./stat-card.component.scss'],
})
export class StatCardComponent {
  @Input() title: string = '';
  @Input() value: string = '';
  @Input() change?: string;
  @Input() icon: string = 'pi-info-circle';
  @Input() trend: 'up' | 'down' | 'neutral' = 'neutral';
}
