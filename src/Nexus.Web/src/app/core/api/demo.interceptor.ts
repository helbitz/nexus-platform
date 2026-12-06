// Demo API interceptor.
//
// Static hosts (GitHub Pages) cannot run the .NET gateway, SQL Server/Postgres
// or Elasticsearch. This interceptor answers every call the SPA makes with
// realistic mock data, including simple in-memory CRUD so the demo is fully
// interactive (create/update/delete products, categories, brands, collections
// and orders).
//
// It is only registered when `environment.demo` is true (the `demo` build
// configuration), and it never talks to a backend.
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { createDemoToken, DEMO_TENANT, DEMO_USER } from '../auth/demo-token';
import {
  Brand,
  CategoryTreeNode,
  Collection,
  DashboardMetrics,
  OrderDetail,
  OrderSummary,
  ProductDetail,
  ProductSummary,
  RevenueMetric,
  TokenResponse,
} from '../models';

// ---------------------------------------------------------------------------
// Mock store
// ---------------------------------------------------------------------------

interface DemoProduct {
  id: number;
  name: string;
  slug: string;
  sku: string;
  priceAmount: number;
  currencyCode: string;
  status: 'active' | 'draft' | 'archived';
  categoryId: number | null;
  brandId: number | null;
  description: string;
  imageUrl: string | null;
  createdAt: string;
}

interface DemoOrder extends OrderDetail {
  status: string;
}

const categories: CategoryTreeNode[] = [
  { id: 1, name: 'Electronics', slug: 'electronics', description: 'Connected devices and accessories', parentId: null, productCount: 0 },
  { id: 2, name: 'Smartphones', slug: 'smartphones', description: 'Phones and mobile devices', parentId: 1, productCount: 0 },
  { id: 3, name: 'Laptops', slug: 'laptops', description: 'Portable computers', parentId: 1, productCount: 0 },
  { id: 4, name: 'Apparel', slug: 'apparel', description: 'Clothing and wearables', parentId: null, productCount: 0 },
  { id: 5, name: 'Home & Kitchen', slug: 'home-kitchen', description: 'Everyday home goods', parentId: null, productCount: 0 },
  { id: 6, name: 'Footwear', slug: 'footwear', description: 'Shoes, sneakers and boots', parentId: null, productCount: 0 },
  { id: 7, name: 'Bags', slug: 'bags', description: 'Backpacks, totes and travel bags', parentId: null, productCount: 0 },
  { id: 8, name: 'Outdoor', slug: 'outdoor', description: 'Outdoor and adventure gear', parentId: null, productCount: 0 },
  { id: 9, name: 'Stationery', slug: 'stationery', description: 'Notebooks and desk supplies', parentId: null, productCount: 0 },
];

const brands: Brand[] = [
  { id: 1, name: 'Aurora', slug: 'aurora', logo: null, createdAt: '2026-01-12' },
  { id: 2, name: 'Solaris', slug: 'solaris', logo: null, createdAt: '2026-01-14' },
  { id: 3, name: 'Nomad', slug: 'nomad', logo: null, createdAt: '2026-02-02' },
  { id: 4, name: 'Ember', slug: 'ember', logo: null, createdAt: '2026-02-10' },
  { id: 5, name: 'Lumen', slug: 'lumen', logo: null, createdAt: '2026-02-22' },
  { id: 6, name: 'Atlas', slug: 'atlas', logo: null, createdAt: '2026-03-01' },
  { id: 7, name: 'Cobalt', slug: 'cobalt', logo: null, createdAt: '2026-03-15' },
  { id: 8, name: 'Pico', slug: 'pico', logo: null, createdAt: '2026-04-03' },
  { id: 9, name: 'Verde', slug: 'verde', logo: null, createdAt: '2026-04-19' },
  { id: 10, name: 'Nova', slug: 'nova', logo: null, createdAt: '2026-05-06' },
];

const products: DemoProduct[] = [
  { id: 1, name: 'Aurora Wireless Headphones', slug: 'aurora-wireless-headphones', sku: 'NX-AUR-001', priceAmount: 149, currencyCode: 'USD', status: 'active', categoryId: 1, brandId: 1, description: 'Over-ear wireless headphones with active noise cancellation.', imageUrl: null, createdAt: '2026-06-01' },
  { id: 2, name: 'Solaris Smart Watch', slug: 'solaris-smart-watch', sku: 'NX-SOL-002', priceAmount: 229.5, currencyCode: 'USD', status: 'active', categoryId: 1, brandId: 2, description: 'Fitness tracking smart watch with a bright AMOLED display.', imageUrl: null, createdAt: '2026-06-04' },
  { id: 3, name: 'Nomad Travel Backpack', slug: 'nomad-travel-backpack', sku: 'NX-NOM-003', priceAmount: 89.99, currencyCode: 'USD', status: 'active', categoryId: 7, brandId: 3, description: 'Weather-resistant 32L travel backpack.', imageUrl: null, createdAt: '2026-06-11' },
  { id: 4, name: 'Ember Ceramic Mug', slug: 'ember-ceramic-mug', sku: 'NX-EMB-004', priceAmount: 24.5, currencyCode: 'USD', status: 'draft', categoryId: 5, brandId: 4, description: 'Hand-glazed ceramic mug, 350ml.', imageUrl: null, createdAt: '2026-07-02' },
  { id: 5, name: 'Lumen Desk Lamp', slug: 'lumen-desk-lamp', sku: 'NX-LUM-005', priceAmount: 64, currencyCode: 'USD', status: 'active', categoryId: 5, brandId: 5, description: 'Dimmable LED desk lamp with a warm-to-cool range.', imageUrl: null, createdAt: '2026-07-09' },
  { id: 6, name: 'Atlas Running Shoes', slug: 'atlas-running-shoes', sku: 'NX-ATL-006', priceAmount: 119.95, currencyCode: 'USD', status: 'active', categoryId: 6, brandId: 6, description: 'Lightweight road running shoes with a carbon plate.', imageUrl: null, createdAt: '2026-07-21' },
  { id: 7, name: 'Cobalt Denim Jacket', slug: 'cobalt-denim-jacket', sku: 'NX-COB-007', priceAmount: 79, currencyCode: 'USD', status: 'archived', categoryId: 4, brandId: 7, description: 'Classic rigid denim jacket, unlined.', imageUrl: null, createdAt: '2026-08-01' },
  { id: 8, name: 'Pico Bluetooth Speaker', slug: 'pico-bluetooth-speaker', sku: 'NX-PIC-008', priceAmount: 54.99, currencyCode: 'USD', status: 'active', categoryId: 1, brandId: 8, description: 'Pocket-sized waterproof Bluetooth speaker.', imageUrl: null, createdAt: '2026-08-14' },
  { id: 9, name: 'Verde Water Bottle', slug: 'verde-water-bottle', sku: 'NX-VER-009', priceAmount: 32, currencyCode: 'USD', status: 'active', categoryId: 8, brandId: 9, description: 'Insulated stainless steel bottle, 750ml.', imageUrl: null, createdAt: '2026-09-03' },
  { id: 10, name: 'Nova Notebook', slug: 'nova-notebook', sku: 'NX-NOV-010', priceAmount: 18.75, currencyCode: 'USD', status: 'draft', categoryId: 9, brandId: 10, description: 'Dot-grid hardcover notebook, 120 pages.', imageUrl: null, createdAt: '2026-09-22' },
];

interface DemoCollection {
  id: number;
  name: string;
  slug: string;
  description: string;
  productIds: number[];
}

const collections: DemoCollection[] = [
  { id: 1, name: 'Summer Essentials', slug: 'summer-essentials', description: 'Sunny-day travel and outdoor picks.', productIds: [3, 9, 8] },
  { id: 2, name: 'Work From Home', slug: 'work-from-home', description: 'Desk and focus gear for the home office.', productIds: [2, 5, 10] },
  { id: 3, name: 'Trail Ready', slug: 'trail-ready', description: 'Gear built for long days outside.', productIds: [3, 6, 9] },
];

function buildOrder(
  id: string,
  customerId: string,
  status: string,
  createdAt: string,
  paymentMethod: string,
  shipping: { street: string; city: string; state: string; postalCode: string; country: string },
  items: Array<{ productId: number; sku: string; quantity: number; unitPrice: number }>
): DemoOrder {
  const lineItems = items.map((item) => ({
    productId: item.productId,
    itemSku: { value: item.sku },
    sku: item.sku,
    productSku: item.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    currencyCode: 'USD',
    subtotal: item.quantity * item.unitPrice,
  }));
  const totalAmount = lineItems.reduce((sum, item) => sum + item.subtotal, 0);
  return {
    id,
    customerId,
    totalAmount: Math.round(totalAmount * 100) / 100,
    currency: 'USD',
    shippingAddress: shipping,
    selectedPaymentMethod: paymentMethod,
    status,
    lineItems,
    createdAt,
    updatedAt: createdAt,
  };
}

const ordersStore: DemoOrder[] = [
  buildOrder('ord_100001', 'cust_001', 'pending', '2026-12-05T10:12:00Z', 'CreditCard', { street: '1 Rothschild Blvd', city: 'Tel Aviv', state: 'TA', postalCode: '67001', country: 'IL' }, [{ productId: 1, sku: 'NX-AUR-001', quantity: 1, unitPrice: 149 }]),
  buildOrder('ord_100002', 'cust_002', 'processing', '2026-12-04T15:40:00Z', 'PayPal', { street: '22 Zion St', city: 'Haifa', state: 'HA', postalCode: '31001', country: 'IL' }, [{ productId: 2, sku: 'NX-SOL-002', quantity: 1, unitPrice: 229.5 }]),
  buildOrder('ord_100003', 'cust_003', 'shipped', '2026-12-03T09:05:00Z', 'CreditCard', { street: '9 Herzl St', city: 'Jerusalem', state: 'JM', postalCode: '91060', country: 'IL' }, [{ productId: 3, sku: 'NX-NOM-003', quantity: 1, unitPrice: 89.99 }, { productId: 9, sku: 'NX-VER-009', quantity: 1, unitPrice: 32 }]),
  buildOrder('ord_100004', 'cust_004', 'delivered', '2026-11-28T18:22:00Z', 'CreditCard', { street: '4 Dizengoff St', city: 'Tel Aviv', state: 'TA', postalCode: '66324', country: 'IL' }, [{ productId: 5, sku: 'NX-LUM-005', quantity: 1, unitPrice: 64 }]),
  buildOrder('ord_100005', 'cust_005', 'processing', '2026-12-02T13:47:00Z', 'PayPal', { street: '40 Atzmaut Rd', city: 'Beersheba', state: 'SG', postalCode: '84001', country: 'IL' }, [{ productId: 6, sku: 'NX-ATL-006', quantity: 1, unitPrice: 119.95 }]),
  buildOrder('ord_100006', 'cust_006', 'cancelled', '2026-11-25T11:19:00Z', 'CreditCard', { street: '7 Balfour St', city: 'Sakhnin', state: 'SG', postalCode: '83901', country: 'IL' }, [{ productId: 7, sku: 'NX-COB-007', quantity: 1, unitPrice: 79 }]),
  buildOrder('ord_100007', 'cust_007', 'pending', '2026-12-06T08:03:00Z', 'CreditCard', { street: '12 Kaplan St', city: 'Tel Aviv', state: 'TA', postalCode: '67459', country: 'IL' }, [{ productId: 8, sku: 'NX-PIC-008', quantity: 1, unitPrice: 54.99 }, { productId: 4, sku: 'NX-EMB-004', quantity: 1, unitPrice: 24.5 }]),
  buildOrder('ord_100008', 'cust_008', 'delivered', '2026-11-20T16:30:00Z', 'Cash', { street: '3 HaHagana St', city: 'Eilat', state: 'HA', postalCode: '88901', country: 'IL' }, [{ productId: 10, sku: 'NX-NOV-010', quantity: 1, unitPrice: 18.75 }]),
];

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function categoryName(id: number | null): string | null {
  if (id === null) return null;
  return categories.find((category) => category.id === id)?.name ?? null;
}

function brandName(id: number | null): string | null {
  if (id === null) return null;
  return brands.find((brand) => brand.id === id)?.name ?? null;
}

function productSummary(product: DemoProduct): ProductSummary {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: { amount: product.priceAmount, currencyCode: product.currencyCode },
    status: product.status,
    imageUrl: product.imageUrl,
    category: categoryName(product.categoryId),
    brand: brandName(product.brandId),
  };
}

function productDetail(product: DemoProduct): ProductDetail {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    tenantId: DEMO_TENANT,
    price: { amount: product.priceAmount, currencyCode: product.currencyCode },
    variants: [
      {
        name: 'Default',
        attributeName: 'Color',
        attributeValue: 'Standard',
        variantSku: { value: product.sku },
      },
    ],
    createdAt: product.createdAt,
    updatedAt: product.createdAt,
  };
}

function orderSummary(order: DemoOrder): OrderSummary {
  return {
    id: order.id,
    customerId: order.customerId,
    totalAmount: order.totalAmount,
    currency: order.currency,
    shippingCity: order.shippingAddress.city,
    paymentMethod: order.selectedPaymentMethod,
    selectedPaymentMethod: order.selectedPaymentMethod,
    status: order.status,
    createdAt: order.createdAt,
    lineItems: order.lineItems.map((item) => ({
      productId: item.productId,
      itemSku: { value: item.sku ?? item.productSku },
      quantity: item.quantity,
    })),
  };
}

function collectionView(collection: DemoCollection): Collection {
  return {
    id: collection.id,
    name: collection.name,
    slug: collection.slug,
    description: collection.description,
    products: collection.productIds
      .map((id) => products.find((product) => product.id === id))
      .filter((product): product is DemoProduct => Boolean(product))
      .map(productSummary),
  };
}

function categoryView(category: CategoryTreeNode): CategoryTreeNode {
  return {
    ...category,
    productCount: products.filter((product) => product.categoryId === category.id).length,
  };
}

function brandView(brand: Brand): Brand {
  return {
    ...brand,
    productCount: products.filter((product) => product.brandId === brand.id).length,
  };
}

function dashboardMetrics(): DashboardMetrics {
  const revenueTrend: RevenueMetric[] = [
    { date: '2026-12-01', revenue: 4860, orders: 34, avgOrderValue: 142.9 },
    { date: '2026-12-02', revenue: 5720, orders: 41, avgOrderValue: 139.5 },
    { date: '2026-12-03', revenue: 4310, orders: 29, avgOrderValue: 148.6 },
    { date: '2026-12-04', revenue: 6095, orders: 45, avgOrderValue: 135.4 },
    { date: '2026-12-05', revenue: 5240, orders: 38, avgOrderValue: 137.9 },
    { date: '2026-12-06', revenue: 3990, orders: 27, avgOrderValue: 147.8 },
  ];

  const topProducts = products.slice(0, 5).map((product, index) => ({
    id: product.id,
    name: product.name,
    revenue: Math.round((4200 - index * 520) * 100) / 100,
    unitsSold: 92 - index * 11,
    orders: 64 - index * 8,
  }));

  const statusCounts = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => ({
    status,
    count: ordersStore.filter((order) => order.status === status).length,
  }));
  const totalStatuses = statusCounts.reduce((sum, entry) => sum + entry.count, 0) || 1;

  return {
    totalRevenue: 41250,
    totalOrders: ordersStore.length + 1276,
    totalProducts: products.length,
    totalCustomers: 1284,
    conversionRate: 0.034,
    revenueTrend,
    topProducts,
    orderStatus: statusCounts.map((entry) => ({
      status: entry.status,
      count: entry.count,
      percentage: Math.round((entry.count / totalStatuses) * 100),
    })),
    recentOrders: ordersStore.slice(0, 5).map(orderSummary),
  };
}

// ---------------------------------------------------------------------------
// Interceptor
// ---------------------------------------------------------------------------

function respond<T>(body: T, delayMs = 120): Observable<HttpResponse<T>> {
  return of(new HttpResponse<T>({ status: 200, body })).pipe(delay(delayMs));
}

export const demoApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.demo) {
    return next(req);
  }

  const url = (req.url.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  const method = (req.method || 'GET').toUpperCase();
  const body = (req.body ?? {}) as Record<string, any>;

  // ---- Auth -------------------------------------------------------------
  if (url === environment.authUrl && method === 'POST') {
    const sub = typeof body['sub'] === 'string' && body['sub'] ? body['sub'] : DEMO_USER;
    const tenant = typeof body['tenant'] === 'string' && body['tenant'] ? body['tenant'] : DEMO_TENANT;
    return respond<TokenResponse>({ token: createDemoToken(sub, tenant) });
  }

  // ---- Health -----------------------------------------------------------
  if (url === '/health' && method === 'GET') {
    return respond({
      status: 'healthy' as const,
      timestamp: new Date().toISOString(),
      services: {
        gateway: { status: 'healthy' as const },
        catalog: { status: 'healthy' as const },
        orders: { status: 'healthy' as const },
      },
      uptime: 'demo',
      version: environment.version,
    }, 300);
  }

  // ---- Analytics --------------------------------------------------------
  if (url === '/analytics/dashboard' && method === 'GET') {
    return respond(dashboardMetrics(), 240);
  }

  // ---- Orders -----------------------------------------------------------
  if (url === '/orders' && method === 'GET') {
    const limit = Number(req.params.get('limit') ?? 0);
    const summaries = ordersStore
      .slice()
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .map(orderSummary);
    return respond(limit > 0 ? summaries.slice(0, limit) : summaries);
  }

  if (url === '/orders' && method === 'POST') {
    const items = Array.isArray(body['items'])
      ? (body['items'] as Array<{ productId: number; sku: string; quantity: number; unitPrice: number }>)
      : [];
    const shipping = {
      street: String(body['street'] ?? '1 Demo St'),
      city: String(body['city'] ?? 'Tel Aviv'),
      state: String(body['state'] ?? 'TA'),
      postalCode: String(body['postalCode'] ?? '67001'),
      country: String(body['country'] ?? 'IL'),
    };
    const order = buildOrder(
      `ord_${Date.now().toString().slice(-6)}`,
      String(body['customerId'] ?? 'cust_demo'),
      'pending',
      new Date().toISOString(),
      String(body['paymentMethod'] ?? 'CreditCard'),
      shipping,
      items.length > 0 ? items : [{ productId: 1, sku: 'NX-AUR-001', quantity: 1, unitPrice: 149 }]
    );
    ordersStore.push(order);
    return respond(order);
  }

  const orderStatusMatch = url.match(/^\/orders\/([^/]+)\/status$/);
  if (orderStatusMatch && method === 'PUT') {
    const id = orderStatusMatch[1];
    const order = ordersStore.find((entry) => entry.id === id);
    if (order && typeof body['status'] === 'string') {
      order.status = body['status'];
      order.updatedAt = new Date().toISOString();
    }
    return respond(order ? orderSummary(order) : { success: true });
  }

  const orderMatch = url.match(/^\/orders\/([^/]+)$/);
  if (orderMatch && method === 'GET') {
    const order = ordersStore.find((entry) => entry.id === orderMatch[1]);
    return respond(order ?? ordersStore[0]);
  }

  // ---- Catalog products --------------------------------------------------
  if (url === '/catalog/products' && method === 'GET') {
    const search = (req.params.get('search') ?? '').toLowerCase();
    const status = req.params.get('status');
    const categoryId = req.params.get('category');
    const brandId = req.params.get('brand');
    const sort = req.params.get('sort') ?? 'name';

    let result = products.filter((product) => {
      if (search) {
        const haystack = `${product.name} ${product.sku} ${product.slug}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      if (status && product.status !== status) return false;
      if (categoryId && product.categoryId !== Number(categoryId)) return false;
      if (brandId && product.brandId !== Number(brandId)) return false;
      return true;
    });

    if (sort === 'price') {
      result = result.slice().sort((a, b) => a.priceAmount - b.priceAmount);
    } else if (sort === 'created') {
      result = result.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      result = result.slice().sort((a, b) => a.name.localeCompare(b.name));
    }

    return respond(result.map(productSummary));
  }

  const productMatch = url.match(/^\/catalog\/products\/(\d+)$/);
  if (productMatch && method === 'GET') {
    const product = products.find((entry) => entry.id === Number(productMatch[1]));
    return respond(product ? productDetail(product) : products[0] && productDetail(products[0]));
  }

  if (url === '/catalog/products' && method === 'POST') {
    const newProduct = createProduct(body);
    products.push(newProduct);
    return respond(productSummary(newProduct));
  }

  if (productMatch && method === 'PUT') {
    const product = products.find((entry) => entry.id === Number(productMatch[1]));
    if (product) {
      applyProductPayload(product, body);
      product.createdAt = product.createdAt ?? new Date().toISOString();
    }
    return respond(product ? productSummary(product) : { success: true });
  }

  if (productMatch && method === 'DELETE') {
    const id = Number(productMatch[1]);
    const index = products.findIndex((entry) => entry.id === id);
    if (index >= 0) products.splice(index, 1);
    return respond({ success: true });
  }

  // ---- Catalog categories -----------------------------------------------
  if (url === '/catalog/categories' && method === 'GET') {
    return respond(categories.map(categoryView));
  }

  if (url === '/catalog/categories' && method === 'POST') {
    const category: CategoryTreeNode = {
      id: nextId(categories),
      name: String(body['name'] ?? 'New Category'),
      slug: String(body['slug'] ?? 'new-category'),
      description: body['description'] ? String(body['description']) : null,
      parentId: body['parentId'] ? Number(body['parentId']) : null,
      productCount: 0,
    };
    categories.push(category);
    return respond(categoryView(category));
  }

  const categoryMatch = url.match(/^\/catalog\/categories\/(\d+)$/);
  if (categoryMatch && method === 'PUT') {
    const category = categories.find((entry) => entry.id === Number(categoryMatch[1]));
    if (category) {
      category.name = String(body['name'] ?? category.name);
      category.slug = String(body['slug'] ?? category.slug);
      category.description = body['description'] ? String(body['description']) : null;
      category.parentId = body['parentId'] ? Number(body['parentId']) : null;
    }
    return respond(category ? categoryView(category) : { success: true });
  }

  if (categoryMatch && method === 'DELETE') {
    const id = Number(categoryMatch[1]);
    const index = categories.findIndex((entry) => entry.id === id);
    if (index >= 0) categories.splice(index, 1);
    return respond({ success: true });
  }

  // ---- Catalog brands ---------------------------------------------------
  if (url === '/catalog/brands' && method === 'GET') {
    return respond(brands.map(brandView));
  }

  if (url === '/catalog/brands' && method === 'POST') {
    const brand: Brand = {
      id: nextId(brands),
      name: String(body['name'] ?? 'New Brand'),
      slug: String(body['slug'] ?? 'new-brand'),
      logo: body['logo'] ? String(body['logo']) : null,
      createdAt: new Date().toISOString(),
    };
    brands.push(brand);
    return respond(brandView(brand));
  }

  const brandMatch = url.match(/^\/catalog\/brands\/(\d+)$/);
  if (brandMatch && method === 'PUT') {
    const brand = brands.find((entry) => entry.id === Number(brandMatch[1]));
    if (brand) {
      brand.name = String(body['name'] ?? brand.name);
      brand.slug = String(body['slug'] ?? brand.slug);
      brand.logo = body['logo'] ? String(body['logo']) : null;
    }
    return respond(brand ? brandView(brand) : { success: true });
  }

  if (brandMatch && method === 'DELETE') {
    const id = Number(brandMatch[1]);
    const index = brands.findIndex((entry) => entry.id === id);
    if (index >= 0) brands.splice(index, 1);
    return respond({ success: true });
  }

  // ---- Catalog collections ---------------------------------------------
  if (url === '/catalog/collections' && method === 'GET') {
    return respond(collections.map(collectionView));
  }

  if (url === '/catalog/collections' && method === 'POST') {
    const collection: DemoCollection = {
      id: nextId(collections),
      name: String(body['name'] ?? 'New Collection'),
      slug: String(body['slug'] ?? 'new-collection'),
      description: String(body['description'] ?? ''),
      productIds: Array.isArray(body['productIds']) ? body['productIds'].map(Number) : [],
    };
    collections.push(collection);
    return respond(collectionView(collection));
  }

  const collectionMatch = url.match(/^\/catalog\/collections\/(\d+)$/);
  if (collectionMatch && method === 'PUT') {
    const collection = collections.find((entry) => entry.id === Number(collectionMatch[1]));
    if (collection) {
      collection.name = String(body['name'] ?? collection.name);
      collection.slug = String(body['slug'] ?? collection.slug);
      collection.description = String(body['description'] ?? '');
      collection.productIds = Array.isArray(body['productIds']) ? body['productIds'].map(Number) : [];
    }
    return respond(collection ? collectionView(collection) : { success: true });
  }

  if (collectionMatch && method === 'DELETE') {
    const id = Number(collectionMatch[1]);
    const index = collections.findIndex((entry) => entry.id === id);
    if (index >= 0) collections.splice(index, 1);
    return respond({ success: true });
  }

  // Not part of the demo surface — let the request fall through so a missing
  // static route behaves like the real deployment (404).
  return next(req);
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function createProduct(body: Record<string, any>): DemoProduct {
  const name = String(body['name'] ?? 'Untitled Product');
  const slug = body['slug'] ? String(body['slug']) : name.toLowerCase().replace(/\s+/g, '-');
  return {
    id: nextId(products),
    name,
    slug,
    sku: body['sku'] ? String(body['sku']) : `NX-DEMO-${nextId(products)}`,
    priceAmount: Number(body['price'] ?? 0) || 0,
    currencyCode: String(body['currency'] ?? 'USD'),
    status: (body['status'] === 'draft' || body['status'] === 'archived' ? body['status'] : 'active') as DemoProduct['status'],
    categoryId: body['categoryId'] !== undefined && body['categoryId'] !== null ? Number(body['categoryId']) : null,
    brandId: body['brandId'] !== undefined && body['brandId'] !== null ? Number(body['brandId']) : null,
    description: String(body['description'] ?? ''),
    imageUrl: body['imageUrl'] ? String(body['imageUrl']) : null,
    createdAt: new Date().toISOString(),
  };
}

function applyProductPayload(product: DemoProduct, body: Record<string, any>): void {
  if (body['name'] !== undefined) product.name = String(body['name']);
  if (body['slug'] !== undefined) product.slug = body['slug'] ? String(body['slug']) : product.slug;
  if (body['sku'] !== undefined) product.sku = body['sku'] ? String(body['sku']) : product.sku;
  if (body['price'] !== undefined) product.priceAmount = Number(body['price']) || 0;
  if (body['currency'] !== undefined) product.currencyCode = String(body['currency']);
  if (body['status'] !== undefined) product.status = body['status'] as DemoProduct['status'];
  if (body['categoryId'] !== undefined) product.categoryId = body['categoryId'] === null ? null : Number(body['categoryId']);
  if (body['brandId'] !== undefined) product.brandId = body['brandId'] === null ? null : Number(body['brandId']);
  if (body['description'] !== undefined) product.description = String(body['description'] ?? '');
  if (body['imageUrl'] !== undefined) product.imageUrl = body['imageUrl'] ? String(body['imageUrl']) : null;
}
