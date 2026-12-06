import { Component, signal, computed, inject, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute, NavigationEnd, RouterLink } from '@angular/router';
import { CommonModule, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { NotificationService } from '../../services/notification.service';
import { LoadingService } from '../../services/loading.service';
import { ApiService } from '../../../core/api/api.service';
import { TranslationService } from '../../../core/services/translation.service';
import { HealthCheckService } from '../../../core/services/health-check.service';
import { LanguageSwitcherComponent } from '../../components/language-switcher/language-switcher.component';
import { filter, startWith, switchMap, debounceTime, distinctUntilChanged, catchError } from 'rxjs/operators';
import { of, Subject } from 'rxjs';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LanguageSwitcherComponent, TitleCasePipe],
  template: `
    <header class="header" role="banner">
      <div class="header-left">
        <button class="menu-btn" (click)="toggleSidebar()" aria-label="Toggle sidebar">
          <i class="pi pi-bars" aria-hidden="true"></i>
        </button>
        <nav class="breadcrumb" aria-label="breadcrumb">
          <ng-container *ngFor="let crumb of breadcrumbs(); let last = last">
            <a *ngIf="!last" [routerLink]="crumb.route">{{ crumb.label }}</a>
            <span *ngIf="last">{{ crumb.label }}</span>
            <i *ngIf="!last" class="pi pi-chevron-right breadcrumb-separator" aria-hidden="true"></i>
          </ng-container>
        </nav>
      </div>

      <div class="header-center">
        <div class="global-search">
          <i class="pi pi-search" aria-hidden="true"></i>
          <input type="text" placeholder="Search products..."
                 [(ngModel)]="searchTerm" (input)="onSearchInput()"
                 aria-label="Search products" />
          <!-- Search Results Dropdown -->
          <div class="search-dropdown" *ngIf="searchResults().length > 0" role="listbox">
            <div class="search-result-item"
                 *ngFor="let result of searchResults()"
                 (click)="navigateToProduct(result.id)">
              <div class="search-result-name">{{ result.name }}</div>
              <div class="search-result-sku">{{ result.sku }}</div>
            </div>
            <div class="search-result-footer" *ngIf="searchResults().length === 10">
              <a [routerLink]="['/catalog/products']" (click)="clearSearch()">View all results →</a>
            </div>
          </div>
        </div>
      </div>

      <div class="header-right">
        <app-language-switcher></app-language-switcher>

        <!-- System Status Indicator -->
        <div class="system-status" [class.healthy]="healthService.overallStatus() === 'healthy'"
                                    [class.degraded]="healthService.overallStatus() === 'degraded'"
                                    [class.unhealthy]="healthService.overallStatus() === 'unhealthy'"
                                    [title]="'System: ' + (healthService.overallStatus() | titlecase)">
          <i class="pi"
             [class.pi-circle-fill]="healthService.overallStatus() === 'healthy'"
             [class.pi-exclamation-triangle]="healthService.overallStatus() === 'degraded'"
             [class.pi-times-circle]="healthService.overallStatus() === 'unhealthy'"
             aria-hidden="true">
          </i>
        </div>

        <button type="button" class="header-btn" title="Notifications" aria-label="Notifications">
          <i class="pi pi-bell" aria-hidden="true"></i>
          <span class="badge badge-warning notification-count" *ngIf="notificationCount() > 0" aria-label="{{notificationCount()}} unread notifications">
            {{ notificationCount() }}
          </span>
        </button>

        <button type="button" class="header-btn" (click)="toggleTheme()" [title]="themeService.isDark() ? 'Switch to light mode' : 'Switch to dark mode'" [attr.aria-label]="'Toggle ' + (themeService.isDark() ? 'light' : 'dark') + ' mode'">
          <i class="pi" [class.pi-moon]="themeService.isDark()" [class.pi-sun]="!themeService.isDark()" aria-hidden="true"></i>
        </button>

        <div class="user-menu" [class.open]="isUserMenuOpen()">
          <button class="user-trigger" (click)="toggleUserMenu()" [attr.aria-haspopup]="true" [attr.aria-expanded]="isUserMenuOpen()">
            <div class="user-avatar" aria-hidden="true">{{ userInitials() }}</div>
            <span class="user-name">{{ userName() }}</span>
            <i class="pi pi-chevron-down" aria-hidden="true"></i>
          </button>
          <div class="user-dropdown" role="menu">
            <a class="dropdown-item" routerLink="/settings/profile" role="menuitem">
              <i class="pi pi-user" aria-hidden="true"></i> Profile
            </a>
            <a class="dropdown-item" routerLink="/settings" role="menuitem">
              <i class="pi pi-cog" aria-hidden="true"></i> Settings
            </a>
            <hr class="dropdown-divider" />
            <a class="dropdown-item danger" (click)="logout()" role="menuitem">
              <i class="pi pi-sign-out" aria-hidden="true"></i> Logout
            </a>
          </div>
        </div>
      </div>
    </header>
  `,
  styleUrls: ['./header.component.scss'],
})
export class HeaderComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  public readonly auth = inject(AuthService);
  public readonly themeService = inject(ThemeService);
  private readonly notification = inject(NotificationService);
  public readonly loading = inject(LoadingService);
  private readonly api = inject(ApiService);
  public readonly translation = inject(TranslationService);
  public readonly healthService = inject(HealthCheckService);

  isUserMenuOpen = signal(false);
  searchTerm = '';
  searchResults = signal<any[]>([]);
  breadcrumbs = signal<{ label: string; route?: string }[]>([]);
  private searchSubject = new Subject<string>();

  // Computed signals
  notifications = computed(() => this.notification.notifications());
  notificationCount = computed(() => this.notification.notifications().length);
  userName = computed(() => this.auth.userName());
  userInitials = computed(() => {
    const name = this.auth.userName();
    return name === 'Guest' ? '?' : name.slice(0, 2).toUpperCase();
  });
  isLoading = computed(() => this.loading.isLoading());

  constructor() {
    // Build breadcrumbs from route data
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null!),
      switchMap(() => of(this.buildBreadcrumbs(this.route.root))),
    ).subscribe((crumbs) => this.breadcrumbs.set(crumbs));

    // Debounced search
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((term) => {
        if (term.length < 2) {
          return of([]);
        }
        return this.api.get<any[]>('/catalog/products?search=' + encodeURIComponent(term)).pipe(
          catchError(() => of([]))
        );
      })
    ).subscribe((results) => {
      this.searchResults.set(results || []);
    });
  }

  toggleSidebar(): void {
    const event = new CustomEvent('sidebarToggle');
    window.dispatchEvent(event);
  }

  toggleTheme(): void {
    this.themeService.toggle();
  }

  toggleUserMenu(): void {
    this.isUserMenuOpen.set(!this.isUserMenuOpen());
  }

  logout(): void {
    this.auth.logout();
    this.isUserMenuOpen.set(false);
  }

  onSearchInput(): void {
    this.searchSubject.next(this.searchTerm);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.searchResults.set([]);
  }

  navigateToProduct(id: number): void {
    this.clearSearch();
    this.router.navigate(['/catalog/products/' + id]);
  }

  removeNotification(notification: any): void {
    this.notification.remove(notification);
  }

  getIconForType(type: string): string {
    switch (type) {
      case 'success': return 'pi pi-check-circle';
      case 'info': return 'pi pi-info-circle';
      case 'warning': return 'pi pi-exclamation-triangle';
      case 'error': return 'pi pi-times-circle';
      default: return 'pi pi-info-circle';
    }
  }

  private buildBreadcrumbs(route: ActivatedRoute, url: string[] = [], breadcrumbs: { label: string; route?: string }[] = []): { label: string; route?: string }[] {
    const children: ActivatedRoute[] = route.children ?? [];

    for (const child of children) {
      // Route-tree nodes for redirect/lazy routes can be transient; skip any
      // child whose snapshot has not been initialised instead of dereferencing
      // undefined (this used to throw on the first navigation event).
      const snapshot = child?.snapshot;
      if (!snapshot?.url) continue;

      const routeURL: string = snapshot.url.map((segment) => segment.path).filter(Boolean).join('/');
      if (!routeURL) {
        // Pathless layout route: descend without adding a crumb of its own.
        return this.buildBreadcrumbs(child, url, breadcrumbs);
      }

      const label = snapshot.data?.['breadcrumb'] || routeURL;
      url.push(routeURL);
      breadcrumbs.push({ label, route: `/${url.join('/')}` });
      return this.buildBreadcrumbs(child, url, breadcrumbs);
    }

    return breadcrumbs;
  }
}
