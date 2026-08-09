# Container Diagram

## Overview
This diagram shows the main application containers and their relationships within each major component of Nexus.

```mermaid
graph LR
    subgraph "Client Applications"
        WEB_CLIENT["Web Client\n(Angular SPA)\n- Public Storefront"]
        ADMIN_CLIENT["Admin Client\n(Angular SPA)\n- Management UI"]
        MOBILE_APP["Mobile App\n(Ionic/React Native)"]
        PUBLIC_API["Public API\n(.NET Core Web Host)"]
    end

    subgraph "Backend Services"
        AUTH_SERVICE[("Auth Service\n(.NET Microservice)")]
        CATALOG_SERVICE[("Catalog Service\n(.NET Microservice)")]
        INVENTORY_SERVICE[("Inventory Service\n(.NET Microservice)")]
        ORDER_SERVICE[("Order Service\n(.NET Microservice)")]
        PAYMENT_SERVICE[("Payment Service\n(.NET Microservice)")]
        CUSTOMER_SERVICE[("Customer Service\n(.NET Microservice)")]
        PROMOTION_SERVICE[("Promotion Service\n(.NET Microservice)")]
        NOTIFICATION_SERVICE[("Notification Service\n(.NET Microservice)")]
    end

    subgraph "Shared Infrastructure"
        MESSAGE_BROKER[("Message Broker\nRabbitMQ Cluster")]
        CACHE[(Redis Cache)]
        SEARCH_ENGINE[(Elasticsearch)]
        DATABASE[(PostgreSQL DB)]
        OBJECT_STORAGE[("Object Storage\nMinIO/S3")]
    end

    %% Client-side connections
    WEB_CLIENT --> PUBLIC_API
    ADMIN_CLIENT --> AUTH_SERVICE
    MOBILE_APP --> PUBLIC_API
    
    %% Service-to-service communication
    PUBLIC_API --> AUTH_SERVICE
    PUBLIC_API --> CATALOG_SERVICE
    PUBLIC_API --> INVENTORY_SERVICE
    PUBLIC_API --> ORDER_SERVICE
    PUBLIC_API --> CUSTOMER_SERVICE

    AUTH_SERVICE <--> DATABASE
    CATALOG_SERVICE <--> DATABASE
    INVENTORY_SERVICE <--> DATABASE
    ORDER_SERVICE <--> DATABASE
    PAYMENT_SERVICE <--> DATABASE
    CUSTOMER_SERVICE <--> DATABASE
    PROMOTION_SERVICE <--> DATABASE
    NOTIFICATION_SERVICE <--> DATABASE

    %% Messaging layer
    AUTH_SERVICE --> MESSAGE_BROKER
    CATALOG_SERVICE --> MESSAGE_BROKER
    INVENTORY_SERVICE --> MESSAGE_BROKER
    ORDER_SERVICE --> MESSAGE_BROKER
    PAYMENT_SERVICE --> MESSAGE_BROKER
    CUSTOMER_SERVICE --> MESSAGE_BROKER
    PROMOTION_SERVICE --> MESSAGE_BROKER
    NOTIFICATION_SERVICE --> MESSAGE_BROKER

    %% Caching & Search
    CATALOG_SERVICE --> SEARCH_ENGINE
    INVENTORY_SERVICE --> CACHE
    ORDER_SERVICE --> CACHE
    CATALOG_SERVICE --> OBJECT_STORAGE
    AUTH_SERVICE --> DATABASE

    %% Cross-service references
    style WEB_CLIENT fill:#e1f5fe
    style ADMIN_CLIENT fill:#e8f5e8
    style PUBLIC_API fill:#fff3e0

```

