import { Component, signal, EventEmitter, Output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <aside class="sidebar" [class.collapsed]="isCollapsed()">
      <div class="sidebar-header">
        <div class="logo">
          <span class="logo-icon">⚡</span>
          <span class="logo-text">Nexus</span>
        </div>
        <button class="toggle-btn" (click)="toggle()">
          <i class="pi" [class.pi-angle-double-left]="!isCollapsed()" 
             [class.pi-angle-double-right]="isCollapsed()"></i>
        </button>
      </div>

      <nav class="sidebar-nav">
        <a class="nav-item" routerLink="/dashboard" routerLinkActive="active">
          <i class="pi pi-home"></i>
          <span class="nav-label">Dashboard</span>
        </a>

        <div class="nav-section">
          <span class="nav-section-title" [class.collapsed]="isCollapsed()">Catalog</span>
          <a class="nav-item" routerLink="/catalog/products" routerLinkActive="active">
            <i class="pi pi-box"></i>
            <span class="nav-label">Products</span>
          </a>
          <a class="nav-item" routerLink="/catalog/categories" routerLinkActive="active">
            <i class="pi pi-sitemap"></i>
            <span class="nav-label">Categories</span>
          </a>
          <a class="nav-item" routerLink="/catalog/brands" routerLinkActive="active">
            <i class="pi pi-tag"></i>
            <span class="nav-label">Brands</span>
          </a>
          <a class="nav-item" routerLink="/catalog/attributes" routerLinkActive="active">
            <i class="pi pi-sliders-h"></i>
            <span class="nav-label">Attributes</span>
          </a>
        </div>

        <div class="nav-section">
          <span class="nav-section-title" [class.collapsed]="isCollapsed()">Orders</span>
          <a class="nav-item" routerLink="/orders" routerLinkActive="active">
            <i class="pi pi-shopping-cart"></i>
            <span class="nav-label">Orders</span>
          </a>
        </div>

        <div class="nav-section">
          <span class="nav-section-title" [class.collapsed]="isCollapsed()">Insights</span>
          <a class="nav-item" routerLink="/analytics" routerLinkActive="active">
            <i class="pi pi-chart-line"></i>
            <span class="nav-label">Analytics</span>
          </a>
        </div>
      </nav>
    </aside>
  `,
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent {
  isCollapsed = signal(true);
  @Output() collapsedChange = new EventEmitter<boolean>();

  toggle(): void {
    this.isCollapsed.update(v => !v);
    this.collapsedChange.emit(this.isCollapsed());
  }
}
