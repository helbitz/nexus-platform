# System Context Diagram

## Overview
This diagram shows the highest-level view of the Nexus platform and its interactions with external systems.

```mermaid
graph TD
    subgraph "External Users"
        CUSTOMER["Customer"]
        SELLER["Seller / Merchant"]
        ADMIN["Platform Admin"]
        DEVELOPER["Developer / API Consumer"]
    end

    subgraph "Nexus Platform Boundary"
        WEB_APP[("Web Application\n(Angular SPA)")]
        STOREFRONT["Public Storefront\n(Headless E-commerce)"]
        ADMIN_PANEL["Admin Panel\n(Management UI)"]
        PUBLIC_API["Public API\n(REST/GraphQL)"]

        subgraph "Core Services"
            IDENTITY["Identity Service"]
            CATALOG["Catalog Service"]
            INVENTORY["Inventory Service"]
            ORDER["Order Service"]
            PAYMENT["Payment Service"]
            CUSTOMER_MGMT["Customer Management Service"]
            PROMOTION["Promotion Service"]
            NOTIFICATION["Notification Service"]
        end

        subgraph "Shared Infrastructure"
            MESSAGE_BROKER[("Message Broker\n(RabbitMQ)")]
            CACHE[(Redis Cache)]
            SEARCH_INDEX[(Elasticsearch)]
            STORAGE[("Object Storage\n(CDN-backed)")]
        end
    end

    %% External Integrations
    PAYMENT_GATEWAY["Payment Gateway\n(Stripe/Adyen/PayPal)"]
    SHIPPING_PROVIDER["Shipping Provider\n(FedEx/UPS/DHL)"]
    EMAIL_SERVICE["Email Service\n(SendGrid/SES)"]
    SMS_GATEWAY["SMS Gateway\n(Twilio)"]
    ERP_SYSTEM["ERP System\n(NetSuite/SAP)"]

    %% User interactions with system
    CUSTOMER --> STOREFRONT
    SELLER --> ADMIN_PANEL
    ADMIN --> ADMIN_PANEL
    DEVELOPER --> PUBLIC_API

    %% Internal service communications
    IDENTITY <--> MESSAGE_BROKER
    CATALOG <--> MESSAGE_BROKER
    INVENTORY <--> MESSAGE_BROKER
    ORDER <--> MESSAGE_BROKER
    PAYMENT <--> MESSAGE_BROKER
    CUSTOMER_MGMT <--> MESSAGE_BROKER
    PROMOTION <--> MESSAGE_BROKER
    NOTIFICATION <--> MESSAGE_BROKER

    %% Shared infrastructure connections
    CATALOG --> SEARCH_INDEX
    INVENTORY --> CACHE
    ORDER --> CACHE
    IDENTITY --> CACHE

    %% External integrations
    PAYMENT --> PAYMENT_GATEWAY
    ORDER --> SHIPPING_PROVIDER
    NOTIFICATION --> EMAIL_SERVICE
    NOTIFICATION --> SMS_GATEWAY
    INVENTORY --> ERP_SYSTEM
```

> Note: this is the *target* system context. See [docs/README.md](README.md) for
> which components are implemented today (Catalog, Order, gateway) versus planned.
