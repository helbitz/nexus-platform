// @ts-nocheck - Playwright's fixture type inference doesn't work well with strict TS
import { test as base, expect } from '@playwright/test';

// Custom fixture that mocks authentication
// In dev mode, the app auto-fetches /api/auth/dev-token
// For E2E tests, we intercept the token endpoint

// Extend the built-in test with our fixtures
export const test = base.extend<{
  mockAuth: void;
  authenticatedPage: any;
}>({
  // Intercept auth token endpoint and return a valid token
  mockAuth: [async ({ page }, use) => {
    await page.route('**/api/auth/dev-token', async (route) => {
      // Return a mock JWT token
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJ0ZW5hbnRJZCI6ImRlZmF1bHQiLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTkwMDAwMDAwMH0.mock-signature',
        }),
      });
    });

    // Intercept order API calls with mock data
    await page.route('**/api/orders**', async (route) => {
      const url = route.request().url();
      if (url.includes('/status')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true }),
        });
      } else if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'ord_test_123', totalAmount: 99.99 }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            { id: 'ord_001', customerId: 'cust_001', totalAmount: 299.99, currency: 'USD', status: 'Completed', createdAt: '2025-06-01' },
            { id: 'ord_002', customerId: 'cust_002', totalAmount: 149.50, currency: 'USD', status: 'Processing', createdAt: '2025-06-02' },
            { id: 'ord_003', customerId: 'cust_003', totalAmount: 899.00, currency: 'USD', status: 'Shipped', createdAt: '2025-06-03' },
          ]),
        });
      }
    });

    // Intercept catalog API calls with mock data
    await page.route('**/api/catalog/products**', async (route) => {
      const url = route.request().url();
      if (url.includes('/search=') || url.includes('search=')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            { id: 1, name: 'Blue T-Shirt', sku: 'TS-BLU-001', price: { amount: 29.99, currencyCode: 'USD' }, category: 'Clothing' },
            { id: 2, name: 'Red Hoodie', sku: 'HD-RED-001', price: { amount: 59.99, currencyCode: 'USD' }, category: 'Clothing' },
          ]),
        });
      } else if (url.includes('/1')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 1, name: 'Blue T-Shirt', slug: 'blue-tshirt',
            price: { amount: 29.99, currencyCode: 'USD' },
            category: 'Clothing', sku: 'TS-BLU-001', status: 'active',
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            { id: 1, name: 'Blue T-Shirt', sku: 'TS-BLU-001', price: { amount: 29.99, currencyCode: 'USD' }, category: 'Clothing', status: 'active' },
            { id: 2, name: 'Red Hoodie', sku: 'HD-RED-001', price: { amount: 59.99, currencyCode: 'USD' }, category: 'Clothing', status: 'active' },
            { id: 3, name: 'Black Jeans', sku: 'JN-BLK-001', price: { amount: 79.99, currencyCode: 'USD' }, category: 'Clothing', status: 'active' },
            { id: 4, name: 'Wireless Headphones', sku: 'HP-WIR-001', price: { amount: 199.99, currencyCode: 'USD' }, category: 'Electronics', status: 'active' },
            { id: 5, name: 'Coffee Maker', sku: 'MK-COF-001', price: { amount: 129.99, currencyCode: 'USD' }, category: 'Home', status: 'draft' },
          ]),
        });
      }
    });

    await page.route('**/api/catalog/categories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 1, name: 'Electronics', slug: 'electronics', parentId: null },
          { id: 2, name: 'Smartphones', slug: 'smartphones', parentId: 1 },
          { id: 3, name: 'Laptops', slug: 'laptops', parentId: 1 },
          { id: 4, name: 'Clothing', slug: 'clothing', parentId: null },
        ]),
      });
    });

    await page.route('**/api/catalog/brands', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 1, name: 'NexusTech', slug: 'nexustech' },
          { id: 2, name: 'PrimeWear', slug: 'primewear' },
        ]),
      });
    });

    await page.route('**/api/analytics/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalRevenue: 42530,
          totalOrders: 1284,
          totalProducts: 87,
          conversionRate: 0.034,
          revenueTrend: [
            { date: 'Mon', revenue: 5200 },
            { date: 'Tue', revenue: 4800 },
            { date: 'Wed', revenue: 6100 },
            { date: 'Thu', revenue: 5600 },
            { date: 'Fri', revenue: 6900 },
            { date: 'Sat', revenue: 6200 },
            { date: 'Sun', revenue: 7800 },
          ],
          orderStatus: [
            { status: 'Completed', count: 45 },
            { status: 'Processing', count: 25 },
            { status: 'Shipped', count: 20 },
            { status: 'Cancelled', count: 10 },
          ],
          topProducts: [
            { name: 'Blue T-Shirt', revenue: 4999.50, unitsSold: 250, orders: 180 },
            { name: 'Red Hoodie', revenue: 3499.00, unitsSold: 120, orders: 95 },
          ],
          recentOrders: [
            { id: 'ord_001', customerId: 'cust_001', totalAmount: 299.99, currency: 'USD', status: 'Completed', createdAt: '2025-06-01' },
          ],
        }),
      });
    });

    await use(undefined);
  }, { timeout: 5000 }],

  // Create an authenticated page
  authenticatedPage: ['mockAuth', async ({ page }, use) => {
    await use(page);
  }],
});

export { expect };
