import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="skeleton" 
         [class.skeleton-text]="type === 'text'"
         [class.skeleton-card]="type === 'card'"
         [class.skeleton-circle]="type === 'circle'"
         [class.w-full]="width === 'full'"
         [ngStyle]="customStyle">
    </div>
  `,
  styles: [`
    .skeleton {
      background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 4px;
    }
    
    .skeleton-text { height: 1rem; border-radius: 4px; }
    .skeleton-circle { border-radius: 50%; }
    .skeleton-card { height: 10rem; border-radius: 12px; }
    .w-full { width: 100%; }
    
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    
    .dark-theme .skeleton {
      background: linear-gradient(90deg, #334159 25%, #475569 50%, #334159 75%);
    }
  `]
})
export class SkeletonComponent {
  @Input() type: 'text' | 'card' | 'circle' = 'text';
  @Input() width: 'full' | 'auto' = 'auto';
  @Input() customStyle: any = {};
}
