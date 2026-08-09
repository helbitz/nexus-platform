# Component Usage Guide

## Shared Components

### StatCardComponent (`app-stat-card`)
Display KPI metrics with icon, value, and trend indicator.

```typescript
<app-stat-card
  title="Total Revenue"
  value="$42,530"
  change="+12.5%"
  icon="pi pi-dollar"
  trend="up">
</app-stat-card>
```

**Inputs:**
| Input | Type | Description |
|-------|------|-------------|
| `title` | string | Metric label |
| `value` | string | Primary value display |
| `change` | string | Optional change indicator |
| `icon` | string | PrimeIcons class |
| `trend` | 'up' \| 'down' \| 'neutral' | Trend direction |

---

### SkeletonComponent (`app-skeleton`)
Loading placeholder with shimmer animation.

```typescript
<app-skeleton type="text"></app-skeleton>
<app-skeleton type="card" width="full"></app-skeleton>
<app-skeleton type="circle"></app-skeleton>
```

**Inputs:**
| Input | Type | Default | Description |
|-------|------|---------|-------------|
| `type` | 'text' \| 'card' \| 'circle' | 'text' | Skeleton shape |
| `width` | 'auto' \| 'full' | 'auto' | Width behavior |

---

## Layout Components

### HeaderComponent (`app-header`)
Full header bar with breadcrumbs, search, notifications, dark mode, and user menu.

**Events:**
- `sidebarToggle` (CustomEvent) — Emitted when hamburger menu is clicked
- `focusSearch` (CustomEvent) — Emitted when Ctrl+K is pressed

---

### SidebarComponent (`app-sidebar`)
Collapsible sidebar with navigation items.

**Inputs:**
| Input | Type | Default | Description |
|-------|------|---------|-------------|
| `collapsed` | boolean | false | Whether sidebar is collapsed |

**Events:**
- `sidebarToggle` (EventEmitter<boolean>) — Emitted when toggle button clicked

---

## Services

### ApiService
Centralized HTTP client with auto-JWT, error handling, and loading integration.

```typescript
const api = inject(ApiService);
api.get<Any[]>('/catalog/products').subscribe(...);
api.post('/orders', command).subscribe(...);
```

### AuthService
Reactive JWT authentication with Angular Signals.

```typescript
const auth = inject(AuthService);
auth.login();          // Fetches dev token
auth.logout();         // Clears token
auth.token();          // Current token (Signal)
auth.isAuthenticated();// Boolean signal
```

### NotificationService
Toast/snackbar notification system.

```typescript
const notification = inject(NotificationService);
notification.success('Title', 'Message');
notification.error('Title', 'Message');
notification.warning('Title', 'Message');
```

### LoadingService
Global loading spinner with reference counting.

```typescript
const loading = inject(LoadingService);
loading.show();
loading.hide();
loading.isLoading; // Signal
```

### ThemeService
Dark/light mode management with localStorage persistence.

```typescript
const theme = inject(ThemeService);
theme.toggle();
theme.setTheme('dark' | 'light');
theme.isDark();     // Signal
```

## Design Tokens (SCSS)

Import from `src/styles/_variables.scss`:

| Token | Description | Examples |
|-------|-------------|----------|
| `$primary-*` | Primary color palette | 50, 100, 200, ..., 900 |
| `$gray-*` | Gray color palette | 50, 100, ..., 900 |
| `$success-*`, `$warning-*`, `$error-*`, `$info-*` | Semantic colors | 50, 100, ..., 800 |
| `$border-radius`, `$border-radius-sm` | Border radius | 8px, 6px |
| `$shadow`, `$shadow-md`, `$shadow-lg` | Box shadows | Various |
| `$transition-fast`, `$transition-normal` | Timing functions | 150ms, 250ms |

## Route Configuration

All routes include `data: { breadcrumb: 'Title' }` for breadcrumb navigation.

| Route | Component | Auth Required |
|-------|-----------|---------------|
| `/dashboard` | DashboardComponent | Yes |
| `/catalog/products` | ProductsComponent | Yes |
| `/catalog/products/:id` | ProductsComponent | Yes |
| `/catalog/categories` | CategoriesComponent | Yes |
| `/catalog/brands` | BrandsComponent | Yes |
| `/catalog/collections` | CollectionsComponent | Yes |
| `/orders` | OrdersComponent | Yes |
| `/orders/:id` | OrderDetailComponent | Yes |
| `/analytics` | AnalyticsComponent (lazy) | Yes |
| `/settings/profile` | SettingsComponent (lazy) | Yes |
| `/login` | LoginLayoutComponent | No |

## New Components

### LanguageSwitcherComponent (`app-language-switcher`)
Language selector dropdown for internationalization.

```typescript
<app-language-switcher></app-language-switcher>
```

### AdvancedFilterComponent (`app-advanced-filter`)
Reusable advanced filtering UI with multi-field support.

```typescript
<app-advanced-filter
  [filters]="filterConfigs"
  (filtersChange)="onFilterChange($event)"
  (export)="onExport()">
</app-advanced-filter>
```

**Inputs:**
| Input | Type | Description |
|-------|------|-------------|
| `filters` | FilterConfig[] | Filter field configurations |
| `data` | any[] | Data to filter |

**Outputs:**
| Output | Type | Description |
|--------|------|-------------|
| `filtersChange` | EventEmitter<Record<string, string>> | Emitted when filters change |
| `export` | EventEmitter<void> | Emitted when export clicked |
