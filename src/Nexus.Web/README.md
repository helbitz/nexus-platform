# Nexus Web - Frontend

Angular 22 SPA frontend for the Nexus Platform e-commerce management system.

## Architecture

- **Framework**: Angular 22 (standalone components)
- **UI Library**: PrimeNG 22 + PrimeIcons
- **State Management**: Angular Signals
- **Charts**: Chart.js 4
- **Internationalization**: Multi-language support (English, Spanish)
- **Testing**: Vitest (unit) + Playwright (E2E)
- **PWA**: Service worker + Web manifest
- **HTTP Client**: Angular HttpClient with functional interceptors
- **Styling**: SCSS with design tokens, responsive design

## Project Structure

```
src/
├── app/
│   ├── core/                    # Singleton services & types
│   │   ├── api/                 # HTTP client & interceptors
│   │   ├── auth/                # Authentication & route guards
│   │   ├── config/              # PrimeNG configuration
│   │   ├── models/              # TypeScript interfaces (DTOs)
│   │   └── services/            # Core services (theme, keyboard)
│   ├── shared/                  # Reusable components & utilities
│   │   ├── components/          # Stat card, skeleton
│   │   ├── services/            # Notification, loading
│   │   └── layout/              # Header, sidebar, main layout, login
│   ├── features/                # Feature modules
│   │   ├── dashboard/           # Executive dashboard
│   │   ├── catalog/             # Product/category/brand/collection management
│   │   │   ├── catalog/         # Sub-navigation
│   │   │   ├── products/        # Product list & management
│   │   │   ├── categories/      # Category tree management
│   │   │   ├── brands/          # Brand management
│   │   │   └── collections/     # Collection management
│   │   ├── orders/              # Order management & Kanban
│   │   ├── analytics/           # Analytics dashboard (lazy-loaded)
│   │   └── settings/            # User settings (lazy-loaded)
│   ├── app.config.ts            # App configuration
│   ├── app.routes.ts            # Route definitions
│   ├── app.ts                   # Root component
│   └── app.scss                 # Root component styles
├── styles/                      # Global styles
│   ├── styles.scss              # Entry point
│   └── _variables.scss          # Design tokens
├── environments/                # Environment configuration
└── index.html                   # SPA shell
```

## Development

```bash
# Install dependencies
cd src/Nexus.Web
npm install

# Development server
npm run dev

# Production build
npm run build

# Build with watch
npm run watch
```

The dev server runs on `http://localhost:4200`.

## Configuration

API calls are same-origin by default. `src/environments/environment.ts` sets `apiUrl: ''` and `authUrl: '/auth/token'`, so requests go to whichever host serves the SPA (the gateway at `http://localhost:5000`, or `http://localhost:4200` with `proxy.conf.json` forwarding during `npm start`).

`src/environments/environment.prod.ts` exists but is not wired into the build (no `fileReplacements`), so production builds also use the same-origin default and must be served by the gateway.

## API Integration

The frontend talks to the gateway on the same origin (paths are forwarded verbatim, except the catalog routes where the gateway strips the `/catalog` prefix before proxying):

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/catalog/products` | GET | Product list |
| `/catalog/products/{id}` | GET | Product detail |
| `/catalog/products?search={q}` | GET | Search products |
| `/catalog/categories` | GET | Category tree |
| `/catalog/brands` | GET | Brand list |
| `/orders` | GET | Order history |
| `/orders/{id}` | GET | Order detail |
| `/orders` | POST | Create order |
| `/orders/{id}/status` | PUT | Update order status |
| `/analytics/dashboard` | GET | Aggregated dashboard metrics |
| `/auth/token` | POST | Get a dev JWT token |
| `/health` | GET | Gateway health check |

## Features

### Dark Mode
- Toggle via header button or `Ctrl/Cmd + D`
- System preference detection with `prefers-color-scheme`
- Persists preference in localStorage

### Keyboard Shortcuts
| Shortcut | Action |
|----------|--------|
| Ctrl/Cmd + K | Focus search |
| Ctrl/Cmd + B | Toggle sidebar |
| Ctrl/Cmd + D | Toggle dark mode |
| ? | Show help |
| Esc | Close modals |

### Service Worker (Production)
- Offline support with app shell caching (configuration in `ngsw-config.json`)
- API response caching (1-day TTL)
- Installable as PWA
- Note: Service worker registration needs to be re-enabled by running `npm run add-service-worker` due to Angular 22 compatibility issues

### Internationalization (i18n)
- Multi-language support with JSON translation files (`src/assets/i18n/`)
- Available languages: English (en), Spanish (es)
- Language switcher component in header
- Translations use key-based system (`translation.get('key.path')`)
- Currently translated: Dashboard, Orders, Catalog, Auth, Common UI elements

### Testing
- **Unit Tests**: Vitest with 33 tests covering API service logic, auth token management, theme state, notification lifecycle, and order status mapping
- **E2E Tests**: Playwright with auth flow, navigation, dark mode toggle, search, and responsive design tests
- Run unit tests: `npm run vitest`
- Run E2E tests: `npm run e2e`
- Test coverage includes: auth flows, navigation, loading states, error handling, keyboard shortcuts, and filter behavior

### Configuration Validation
- Environment-specific config validation at application startup
- Checks for required API endpoints and HTTPS in production
- Runtime health check integration with `/health` endpoint
- System status indicator in header showing backend connectivity

### Performance
- Bundle budgets configured in `angular.json`:
  - Initial bundle: 750KB warning, 1MB error
  - Component styles: 10KB warning, 16KB error
  - Third-party bundles: 500KB warning, 1MB error
- Bundle analysis: `npm run analyze` (uses source-map-explorer)
- CI runs production build with budget enforcement
- Route preloading for improved perceived performance

## Contributing

1. Follow Angular style guide
2. Use standalone components
3. Use signals for local state
4. Use inject() for dependency injection
5. Add breadcrumb data to routes
6. Include loading states and error handling
