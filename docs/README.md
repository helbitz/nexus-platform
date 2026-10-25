# Nexus Platform Architecture Documentation

## Overview
This directory contains the architecture diagrams and documentation for **Nexus**, a cloud-native, enterprise-grade multi-tenant SaaS e-commerce platform.

The goal of these documents is to establish clear architectural boundaries, design decisions, and implementation strategies aligned with modern software engineering principles including:

- **Modularity & Separation of Concerns** (Clean Architecture)
- **Scalability Through Loose Coupling**
- **Event-Driven Communication Between Services**
- **Security First Design Principles**
- **Extensibility Without Refactoring Existing Code**

> **Docs describe the target architecture; [05-api-contract.md](05-api-contract.md)
> and the code describe what is implemented today.** The status table below maps
> the two.

---

## 📁 Document Index

| # | Title                          | Description                                                                 |
|---|----------------------------------|-----------------------------------------------------------------------------|
| 01 | System Context Diagram        | High-level view of the platform and its external interactions.              |
| 02 | Container Diagram             | Logical grouping of services, clients, databases, message brokers, etc.     |
| 03 | Component Diagram – Catalog   | Internal breakdown of one representative domain service ("Catalog").        |
| 05 | API Contract                  | The concrete HTTP contract the gateway and services implement today.        |

---

## 🚦 Implementation Status

| Capability                        | Status | Where |
|-----------------------------------|--------|-------|
| API gateway (YARP, JWT auth, claim→header tenant forwarding) | ✅ Implemented | `src/Nexus.Platform` |
| Angular admin SPA (PrimeNG, signals, auth guard, dev proxy)  | ✅ Implemented | `src/Nexus.Web` |
| Catalog service (products/categories/brands/collections/attributes CRUD) | ✅ Implemented | `src/CatalogService` |
| Order service (orders, status lifecycle, analytics)          | ✅ Implemented | `src/OrderService` |
| Dev identity (gateway-issued dev token)                      | ✅ Implemented (replaces: real Identity service) | `POST /auth/token` |
| Full-text product search (Elasticsearch)                     | ✅ Implemented (indexing via domain events) | `src/CatalogService/Infrastructure/Search` |
| Health checks / OpenTelemetry traces+metrics                 | ✅ Implemented | all services (`/health`, OTLP) |
| Domain events via MediatR (in-process)                       | ✅ Implemented | `src/SharedKernel` |
| Outbox pattern / RabbitMQ event propagation                  | 🟨 Planned (broker runs in compose, unused) | — |
| Inventory, Payment, Customer, Promotion, Notification services | 🟨 Planned | docs/01 |
| RBAC roles & permissions                                     | 🟨 Planned (JWT claims in place) | — |
| EF Core migrations                                           | 🟨 Planned (`EnsureCreated` used for dev today) | — |
| Multi-currency order analytics normalization                 | 🟨 Planned (dominant-currency aggregation today) | `GET /analytics/dashboard` |

---

## 🎯 Design Principles Applied

### 🔹 Modularity Over Monolith
Each service is an independent deployable with its own database (`CatalogDb`,
`OrderDb`) and no compile-time references between them — they communicate only
over HTTP through the gateway. `src/SharedKernel` holds the small set of
cross-cutting primitives (entities, value objects, domain events).

### 🔹 Event-Driven Architecture
Aggregates raise domain events; `SaveChangesWithEventsAsync` dispatches them
through MediatR **after** the transaction commits (events carry the real
aggregate id). Today events drive in-process projections (Elasticsearch
indexing); the same handlers can publish to RabbitMQ via the Outbox pattern
when the broker integration lands.

Key events:
```text
ProductCreated / ProductDeleted / ProductVariantAdded (implemented)
InventoryReserved / OrderPlaced / PaymentProcessed /
CustomerRegistered / PromotionActivated (planned)
```

### 🔹 Security First Approach
Security starts at identity level with JWT authentication at the gateway; all
proxied routes require a valid token, and the tenant/user claims are forwarded
to the services as `X-Tenant-Id` / `X-User-Id` headers that services must use
for data scoping (client-supplied tenant parameters are rejected/ignored).

Additional security measures:
- Secrets via environment variables (`NEXUS_DB_PASSWORD`, `NEXUS_JWT_KEY`), never committed
- Swagger UI only outside Production
- Per-tenant unique constraints enforced at the database level
- CSRF/XSS protection built-in via framework defaults

### 🔹 Observability Ready
Every service exposes `/health` (liveness/readiness, DB + Elasticsearch
probes), emits structured logs (Serilog) and exports traces & metrics via
OTLP to the OpenTelemetry collector; Prometheus/Grafana run in compose.

---

## 🧭 Next Steps

1. Replace the dev token issuer with a real Identity service (OIDC) and add RBAC claims
2. Introduce EF Core migrations and drop `EnsureCreated`
3. Outbox-backed RabbitMQ publishing for cross-service events
4. Inventory + Payment bounded contexts (docs/01)
