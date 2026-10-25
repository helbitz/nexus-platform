# API Contract (Implemented)

The concrete HTTP contract implemented by the gateway and the services today,
and consumed by the Angular admin UI (`src/Nexus.Web`). This file is the
source of truth for request/response shapes; the UI models
(`src/app/core/models/index.ts`) mirror it.

Conventions:

- All JSON is **camelCase**; unknown members on requests are ignored.
- Write endpoints bind **one JSON body** (or route values) — no business data
  travels in query strings, except the variant endpoint noted below.
- The gateway is the only public entry point (**:5000**). Services
  (catalog :5001, orders :5002) are reached through it under `/catalog/*` and
  `/orders/*`; the prefix is stripped before proxying.
- Every proxied route requires `Authorization: Bearer <jwt>`; the gateway
  forwards `X-Tenant-Id` (from the `tenant` claim) and `X-User-Id` (from
  `sub`). Services resolve the tenant from `X-Tenant-Id` only — client
 -supplied tenant ids in bodies/queries are ignored.

## Gateway (`Nexus.Platform`, :5000)

| Method & path            | Auth | Description |
|----------------------------|------|-------------|
| `POST /auth/token`         | —    | Dev IdP: `{ "sub": "user-123", "tenant": "default" }` → `{ "token": "<jwt>" }` (1 h expiry). Replace with real Identity service. |
| `GET /health`              | —    | `{ "status": "healthy", "service": "Nexus.Platform" }` |
| `GET /analytics/dashboard` | ✅   | Order metrics merged with the catalog product count (see Orders). Catalog down ⇒ `totalProducts: 0`; order service down ⇒ 502. |
| `ANY /catalog/{rest}`      | ✅   | Proxied to the catalog service as `/{rest}`. |
| `ANY /orders/{rest}`       | ✅   | Proxied to the order service as `/orders/{rest}` (path kept). |
| `ANY /analytics/{rest}`    | ✅   | Proxied to the order service (except `dashboard`, composed here). |
| `GET /*`                   | —    | SPA fallback → `wwwroot/index.html` (static assets served when present). |

## Catalog Service (direct :5001, or via gateway under `/catalog`)

### Products

`ProductDto` (every product response):

```jsonc
{
  "id": 1,
  "name": "Blue T-Shirt",
  "slug": "blue-tshirt",
  "sku": "TS-BLU-001",
  "price": { "amount": 29.99, "currencyCode": "USD" }, // nested — Money VO
  "categoryId": 2, "category": "Clothing",              // name is null when unset
  "brandId": 3,    "brand": "PrimeWear",
  "description": "...",
  "status": "active",            // "active" | "draft" | "archived" (lowercase)
  "imageUrl": "https://...",
  "createdAt": "2026-01-01T00:00:00Z",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

`ProductInput` (POST/PUT body; PUT with `null` fields keeps the existing value
for price currency; empty `slug` regenerates from the name):

```jsonc
{
  "name": "Blue T-Shirt", "slug": null,
  "price": 29.99, "currency": "USD",
  "sku": "TS-BLU-001", "description": "...", "status": "active",
  "categoryId": 2, "brandId": 3, "imageUrl": null
}
```

| Method & path | Description |
|---------------|-------------|
| `GET /products` | List for the tenant. Query keys: `search`/`name`/`sku` (ILIKE contains), `category`/`brand` (ids), `status` (`active|draft|archived`, case-insensitive), `sort` (`name|price|created`), `page`/`pageSize` (1-based; omitted ⇒ all rows). |
| `GET /products/count` | `{ "count": 42 }` — used by the gateway aggregation. |
| `GET /products/{id}` | Single product or 404. |
| `GET /products/search?q=` | Elasticsearch-backed search (requires ES). |
| `POST /products` | 201 + `ProductDto`. Invalid price/currency ⇒ 400; duplicate slug in tenant ⇒ 409. |
| `PUT /products/{id}` | 200 + `ProductDto`, 404, 400, or 409. |
| `DELETE /products/{id}` | 204; raises `ProductDeletedEvent` → removes the ES document. |
| `POST /products/{id}/variants?name=&attributeName=&attributeValue=&sku=` | ⚠️ Legacy exception: still takes **query params**; will move to a body DTO with the variants UI. |

### Categories (flat list; the UI builds the tree from `parentId`)

| Method & path | Body / Result |
|---------------|----------------|
| `GET /categories` | `CategoryDto[]`: `{ id, name, slug, description, parentId, productCount, createdAt }` |
| `POST /categories` | `CategoryInput` `{ name, slug?, description?, parentId? }` → 201 (409 on duplicate slug) |
| `PUT /categories/{id}` | `CategoryInput` → 200; a category cannot be its own parent (400) |
| `DELETE /categories/{id}` | 204; 409 while subcategories exist. Products keep existing (`categoryId` → null). |

### Brands

| Method & path | Body / Result |
|---------------|----------------|
| `GET /brands` | `BrandDto[]`: `{ id, name, slug, logo, productCount, createdAt }` |
| `POST /brands` | `BrandInput` `{ name, slug?, logo? }` → 201 (409 duplicate slug) |
| `PUT /brands/{id}` | `BrandInput` → 200 |
| `DELETE /brands/{id}` | 204; assigned products become unbranded |

### Collections

| Method & path | Body / Result |
|---------------|----------------|
| `GET /collections` | `CollectionDto[]`: `{ id, name, slug, description, products: ProductDto[], createdAt }` |
| `POST /collections` | `CollectionInput` `{ name, slug?, description?, productIds?: long[] }` → 201 |
| `PUT /collections/{id}` | `CollectionInput` — `productIds` (when present) replaces the curated set → 200 |
| `DELETE /collections/{id}` | 204 |

### Attributes

`GET /attributes` → `{ id, name }[]` · `POST /attributes` `{ name }` → 201 (409 duplicate per tenant) · `DELETE /attributes/{id}` → 204.

## Order Service (direct :5002, or via gateway under `/orders`)

`POST /orders` request (flat — matches the order dialog):

```jsonc
{
  "customerId": "11111111-1111-1111-1111-111111111111",
  "street": "1 Main St", "city": "Tel Aviv", "state": "TA",
  "postalCode": "67001", "country": "IL",
  "paymentMethod": "CreditCard",        // CreditCard | PayPal | BankTransfer
  "currency": "USD",                    // optional; default USD
  "items": [
    { "productId": 1, "sku": "TS-BLU-001", "quantity": 2, "unitPrice": 29.99 }
  ]
}
```

Mixed-currency orders are rejected with **400** and a message naming the
order currency. Empty `items` ⇒ 400. Unknown payment method ⇒ 400.

`OrderSummaryDto` (`GET /orders?status=&limit=`, POST response):

```jsonc
{
  "id": "guid", "customerId": "guid",
  "totalAmount": 89.97, "currency": "USD",
  "shippingCity": "Tel Aviv",
  "paymentMethod": "CreditCard", "selectedPaymentMethod": "CreditCard",
  "status": "pending",               // pending|processing|shipped|delivered|cancelled (lowercase)
  "createdAt": "...",
  "lineItems": [ { "productId": 1, "itemSku": { "value": "TS-BLU-001" }, "quantity": 2 } ]
}
```

`GET /orders/{id}` → `OrderDetailDto`: summary fields plus
`shippingAddress { street, city, state, postalCode, country }`, `updatedAt`
and full line items carrying `itemSku { value }`, `sku`, `productSku`
(aliases), `unitPrice`, `currencyCode`, `subtotal`.

| Method & path | Description |
|---------------|-------------|
| `GET /orders` | List for tenant, newest first; `status` filter (case-insensitive), `limit` (recent-orders widgets). |
| `GET /orders/{id}` | Detail or 404. |
| `POST /orders` | 201 + summary. Tenant comes from `X-Tenant-Id`. |
| `PUT /orders/{id}/status` | `{ "status": "shipped" }` → 200 `{ id, status }`; unknown status ⇒ 400. Powers the Kanban board. |

### Analytics (order service; gateway composes `/analytics/dashboard`)

```jsonc
{
  "totalRevenue": 42530.0,     // dominant-currency aggregate (see docs/README)
  "totalOrders": 1284,
  "totalProducts": 87,         // gateway fills from catalog /products/count
  "totalCustomers": 431,
  "conversionRate": 0,         // placeholder until an analytics pipeline exists
  "revenueTrend": [ { "date": "10-19", "revenue": 0, "orders": 0, "avgOrderValue": 0 } ], // last 7 days
  "topProducts": [ { "id": 1, "name": "TS-BLU-001", "revenue": 220, "unitsSold": 8, "orders": 5 } ],
  "orderStatus": [ { "status": "pending", "count": 3, "percentage": 25.0 } ],
  "recentOrders": [ /* OrderSummaryDto, newest 5 */ ]
}
```

## Errors

| Status | Meaning |
|--------|---------|
| 400    | Body validation failure; message in `{ "message": "…" }` (domain rules: price/currency, mixed currencies, FK references). |
| 401    | Missing/expired JWT (gateway). |
| 404    | Unknown id or foreign-tenant id (tenant scoping hides other tenants' rows). |
| 409    | Tenant-scoped uniqueness violation (slug/name) or blocked delete (category with children). |

## Error codes → causes (Postgres)

`23505` unique violation ⇒ 409 · `23503` FK violation ⇒ 400.
