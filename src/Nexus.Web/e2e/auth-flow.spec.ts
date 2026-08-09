import { test, expect } from '@playwright/test';

// Properly formatted JWT token for testing
// Header: { alg: "HS256", typ: "JWT" }
// Payload: { sub: "user-123", tenant: "default", exp: 2533709999, iat: 1700000000, name: "Admin User" }
const TEST_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiJ1c2VyLTEyMyIsInRlbmFudCI6ImRlZmF1bHQiLCJleHAiOjI1MzM3MDk5OTksImlhdCI6MTcwMDAwMDAwMCwibmFtZSI6IkFkbWluIFVzZXIifQ.' +
  'mock-signature';

test.describe('Authentication Flow', () => {

  test('should login successfully and access dashboard', async ({ page }) => {
    // Mock the auth token endpoint (AuthService posts to environment.authUrl)
    await page.route('**/auth/token', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: TEST_TOKEN }),
      });
    });
    // Mock health endpoint
    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'healthy' }),
      });
    });
    // Mock analytics endpoint
    await page.route('**/analytics/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalRevenue: 42530,
          totalOrders: 1284,
          totalProducts: 87,
          conversionRate: 0.034,
          revenueTrend: [],
          orderStatus: [],
          topProducts: [],
          recentOrders: [],
        }),
      });
    });
    // Mock orders endpoint
    await page.route('**/orders**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    // Navigate to login page
    await page.goto('/login');
    await expect(page).toHaveTitle(/Nexus/i);

    // Check login layout is present
    await expect(page.locator('h2')).toContainText('Welcome Back');
    await expect(page.locator('input[placeholder="User ID (sub)"]')).toBeVisible();
    await expect(page.locator('input[placeholder="Tenant ID"]')).toBeVisible();
    await expect(page.locator('button.login-btn:has-text("Get Dev Token")')).toBeVisible();

    // Fill credentials with default values
    await page.fill('input[placeholder="User ID (sub)"]', 'user-123');
    await page.fill('input[placeholder="Tenant ID"]', 'default');

    // Submit login
    await page.click('button.login-btn:has-text("Get Dev Token")');

    // Wait for navigation and dashboard to load
    await page.waitForURL('/dashboard', { timeout: 15000 });

    // Verify KPIs are visible
    await expect(page.locator('.stat-title', { hasText: 'Total Revenue' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=42,530')).toBeVisible();
  });

  test('should show dev login form elements', async ({ page }) => {
    await page.goto('/login');

    // Verify the dev login form is present with correct fields
    await expect(page.locator('h2')).toContainText('Welcome Back');
    await expect(page.locator('input[placeholder="User ID (sub)"]')).toHaveValue('user-123');
    await expect(page.locator('input[placeholder="Tenant ID"]')).toHaveValue('default');

    // Check the "Use Defaults" button is present
    await expect(page.locator('button.secondary:has-text("Use Defaults")')).toBeVisible();
  });

  test('should login with defaults button', async ({ page }) => {
    // Mock the auth token endpoint
    await page.route('**/auth/token', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: TEST_TOKEN }),
      });
    });
    await page.route('**/analytics/dashboard', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) });
    });
    await page.route('**/api/orders**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });
    await page.route('**/api/health', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'healthy' }) });
    });

    await page.goto('/login');

    // Click "Use Defaults" button
    await page.click('button.secondary:has-text("Use Defaults (user-123 / default tenant)")');

    // Should navigate to dashboard
    await page.waitForURL('/dashboard', { timeout: 15000 });
    await expect(page.locator('.stat-title', { hasText: 'Total Revenue' })).toBeVisible({ timeout: 10000 });
  });
});
