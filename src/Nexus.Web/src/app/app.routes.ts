import { Routes } from '@angular/router';
import { MainLayoutComponent } from './shared/layout/main-layout/main-layout.component';
import { LoginLayoutComponent } from './shared/layout/login-layout/login-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ProductsComponent } from './features/catalog/products/products.component';
import { CategoriesComponent } from './features/catalog/categories/categories.component';
import { BrandsComponent } from './features/catalog/brands/brands.component';
import { CollectionsComponent } from './features/catalog/collections/collections.component';
import { OrdersComponent } from './features/orders/orders.component';
import { OrderDetailComponent } from './features/orders/order-detail/order-detail.component';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginLayoutComponent,
    data: { breadcrumb: 'Login' },
  },
  {
    path: '',
    component: MainLayoutComponent,
    // Everything under the shell requires a valid session; the gateway also
    // enforces this server-side (401 -> interceptor logs the user out).
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        component: DashboardComponent,
        data: { breadcrumb: 'Dashboard' },
      },
      // Catalog Routes
      {
        path: 'catalog',
        data: { breadcrumb: 'Catalog' },
        children: [
          {
            path: 'products',
            component: ProductsComponent,
            data: { breadcrumb: 'Products' },
          },
          {
            path: 'products/:id',
            component: ProductsComponent,
            data: { breadcrumb: 'Product Detail' },
          },
          {
            path: 'categories',
            component: CategoriesComponent,
            data: { breadcrumb: 'Categories' },
          },
          {
            path: 'brands',
            component: BrandsComponent,
            data: { breadcrumb: 'Brands' },
          },
          {
            path: 'collections',
            component: CollectionsComponent,
            data: { breadcrumb: 'Collections' },
          },
          {
            path: '',
            redirectTo: 'products',
            pathMatch: 'full',
          },
        ],
      },
      // Orders Routes
      {
        path: 'orders',
        component: OrdersComponent,
        data: { breadcrumb: 'Orders' },
      },
      {
        path: 'orders/:id',
        component: OrderDetailComponent,
        data: { breadcrumb: 'Order Detail' },
      },
      // Analytics (lazy-loaded)
      {
        path: 'analytics',
        loadComponent: () =>
          import('./features/analytics/analytics.component').then((m) => m.AnalyticsComponent),
        data: { breadcrumb: 'Analytics' },
      },
      // Settings (lazy-loaded)
      {
        path: 'settings',
        children: [
          {
            path: '',
            redirectTo: 'profile',
            pathMatch: 'full',
          },
          {
            path: 'profile',
            loadComponent: () =>
              import('./features/settings/settings.component').then((m) => m.SettingsComponent),
            data: { breadcrumb: 'Profile' },
          },
          {
            path: 'theme',
            loadComponent: () =>
              import('./features/settings/settings.component').then((m) => m.SettingsComponent),
            data: { breadcrumb: 'Theme' },
          },
        ],
      },
      // Catch-all
      {
        path: '**',
        redirectTo: '/dashboard',
      },
    ],
  },
];
