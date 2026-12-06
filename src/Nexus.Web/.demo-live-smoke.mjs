import { chromium } from '@playwright/test';

const base = process.env.DEMO_BASE || 'https://nexus.eranhelbitz.com';
const failures = [];
const consoleErrors = [];
const badResponses = [];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${String(error)}`));
page.on('response', (response) => {
  if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
});

async function visit(hashPath, selector) {
  const response = await page.goto(`${base}/${hashPath}`, { waitUntil: 'load', timeout: 30000 });
  if (selector) await page.waitForSelector(selector, { timeout: 20000 });
  await page.waitForTimeout(600);
  return response?.status() ?? 0;
}

try {
  const rootStatus = await visit('', 'app-stat-card');
  const hashUrl = page.url();
  const kpis = (await page.locator('app-stat-card').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  const dashRows = await page.locator('.table-card .data-table tbody tr').count();

  await visit('#/catalog/products', 'table.data-table tbody tr');
  const productRows = await page.locator('table.data-table tbody tr').count();
  const productText = await page.locator('table.data-table').innerText();

  await visit('#/catalog/brands', '.main-content');
  const brandText = await page.locator('.main-content').innerText();

  await visit('#/orders', '.kanban-board');
  const kanbanCards = await page.locator('.order-card').count();

  await visit('#/orders/ord_100001', '.order-detail-page');
  const deepTitle = await page.locator('.order-detail-page h1').innerText();
  const lineItemRows = await page.locator('.order-detail-page table.data-table tbody tr').count();

  await visit('#/catalog/collections', '.collection-card');
  const collectionCards = await page.locator('.collection-card').count();

  // Fresh document load on a hash route: verifies the static host serves 200.
  const freshPage = await browser.newPage();
  const freshResponse = await freshPage.goto(`${base}/#/orders/ord_100001`, { waitUntil: 'load', timeout: 30000 });
  await freshPage.waitForSelector('.order-detail-page', { timeout: 20000 });
  const freshStatus = freshResponse?.status() ?? 0;
  await freshPage.close();

  console.log(JSON.stringify({
    rootStatus, hashUrl, kpis, dashRows,
    productRows, brands: brandText.includes('Aurora'),
    kanbanCards, deepTitle, lineItemRows,
    collectionCards, freshStatus, consoleErrors, badResponses,
  }, null, 2));

  if (rootStatus !== 200) failures.push(`root HTTP ${rootStatus}`);
  if (freshStatus !== 200) failures.push(`fresh hash route HTTP ${freshStatus}`);
  if (!hashUrl.includes('#/dashboard')) failures.push(`root did not route to hash dashboard: ${hashUrl}`);
  if (!kpis.some((k) => k.includes('Total Revenue'))) failures.push('dashboard KPI missing');
  if (dashRows < 2) failures.push(`dashboard rows ${dashRows}`);
  if (productRows < 5 || !productText.includes('NX-AUR-001')) failures.push(`products mock data missing rows=${productRows}`);
  if (!brandText.includes('Aurora')) failures.push('brands mock data missing Aurora');
  if (kanbanCards < 5) failures.push(`orders kanban cards ${kanbanCards}`);
  if (!deepTitle.includes('Order #')) failures.push(`order detail deep link failed: ${deepTitle}`);
  if (lineItemRows < 1) failures.push('order detail line items missing');
  if (collectionCards < 3) failures.push(`collections cards ${collectionCards}`);
} catch (error) {
  failures.push(`exception: ${String(error)}`);
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('SMOKE FAILURES:\n' + failures.join('\n'));
  process.exit(1);
}
console.log(`SMOKE OK: ${base} serves the mock-data demo with hash routing and mocked data.`);
