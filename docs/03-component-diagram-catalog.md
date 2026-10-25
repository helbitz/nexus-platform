# Component Diagram: Catalog Domain

## Overview
This diagram breaks down the internal structure of the **Catalog Service**, showing its key components, dependencies, and data flows. This follows a Clean Architecture / Hexagonal pattern to ensure separation of concerns and testability.

```mermaid
graph TD
    subgraph "Presentation Layer"
        CONTROLLER["API Endpoints\n(Minimal APIs)"]
        ADMIN_CONTROLLER["Admin REST Controller"]
        SEARCH_ENDPOINT["Search Endpoint"]
        WEBHOOK_HANDLER["Inbound Webhook Handler"]
    end

    subgraph "Application Layer"
        PRODUCT_SERVICE["Product Service\n(Use Cases)"]
        CATEGORY_SERVICE["Category Service\n(Use Cases)"]
        BRAND_SERVICE["Brand Service\n(Use Cases)"]
        MEDIA_SERVICE["Media Asset Service"]
        IMPORT_EXPORT_SERVICE["Import/Export Service"]

        COMMAND_HANDLER["Command Handlers\n(MediatR)"]
        EVENT_PUBLISHER["Event Publisher"]
    end

    subgraph "Domain Layer"
        PRODUCT_ENTITY["Product Aggregate Root"]
        CATEGORY_ENTITY["Category Entity"]
        BRAND_ENTITY["Brand Entity"]
        ATTRIBUTE_ENTITY["Attribute Entity"]
        VARIANT_ENTITY["Variant Value Object"]
        COLLECTION_ENTITY["Collection Entity"]
        
        PRICE_VALUE["Money / Price VO"]
        SKU_VALUE["SKU Value Object"]

        PRODUCT_FACTORY["Product Factory"]
        CATEGORY_FACTORY["Category Factory"]
    end

    subgraph "Infrastructure Layer"
        REPOSITORY_INTERFACE["IProductRepository\n(Interface)"]
        EVENT_STORE ["Event Store Adapter\n(Outbox Pattern)"]
        SEARCH_INDEX_ADAPTER["Search Index Adapter\n(Elasticsearch)"]
        MEDIA_STORAGE_ADAPTER["Media Storage Adapter\n(S3/MinIO)"]
        MESSAGE_PUBLISHER["Message Broker Publisher\n(RabbitMQ)"]
    end

    subgraph "External Systems"
        ELASTICSEARCH[("Elasticsearch")]
        S3_MINIO[("Object Storage")]
        RABBIT_MQ[("RabbitMQ Exchange")]
        DATABASE[(PostgreSQL)]
    end

    %% Connections between layers
    CONTROLLER --> PRODUCT_SERVICE
    ADMIN_CONTROLLER --> CATEGORY_SERVICE
    SEARCH_ENDPOINT --> SEARCH_INDEX_ADAPTER
    WEBHOOK_HANDLER --> MEDIA_SERVICE

    PRODUCT_SERVICE --> COMMAND_HANDLER
    CATEGORY_SERVICE --> BRAND_SERVICE
    IMPORT_EXPORT_SERVICE --> PRODUCT_ENTITY

    COMMAND_HANDLER --> PRODUCT_ENTITY
    COMMAND_HANDLER --> REPOSITORY_INTERFACE
    EVENT_PUBLISHER --> MESSAGE_PUBLISHER

    PRODUCT_ENTITY <--> PRICE_VALUE
    PRODUCT_ENTITY <--> SKU_VALUE
    PRODUCT_ENTITY --> VARIANT_ENTITY : Part of

    CATEGORY_FACTORY -.-> CATEGORY_ENTITY
    PRODUCT_FACTORY -.-> PRODUCT_ENTITY

    REPOSITORY_INTERFACE -.-> DATABASE : Uses
    EVENT_STORE -.-> DATABASE : Reads/Writes Events
    SEARCH_INDEX_ADAPTER -.-> ELASTICSEARCH : Indexes Data
    MEDIA_STORAGE_ADAPTER -.-> S3_MINIO : Stores Files
    MESSAGE_PUBLISHER -.-> RABBIT_MQ : Publishes Messages

    %% Styling by layer
    classDef presentation fill:#e1f5fe,stroke:#0277bd;
    classDef application fill:#fff3e0,stroke:#ef6c00;
    classDef domain fill:#e8f5e8,stroke:#2e7d32;
    classDef infrastructure fill:#fce4ec,stroke:#ad145a;

    class CONTROLLER,ADMIN_CONTROLLER,SEARCH_ENDPOINT,WEBHOOK_HANDLER presentation;
    class PRODUCT_SERVICE,CATEGORY_SERVICE,BRAND_SERVICE,MEDIA_SERVICE,IMPORT_EXPORT_SERVICE,COMMAND_HANDLER,EVENT_PUBLISHER application;
    class PRODUCT_ENTITY,CATEGORY_ENTITY,BRAND_ENTITY,ATTRIBUTE_ENTITY,VARIANT_ENTITY,COLLECTION_ENTITY,PRICE_VALUE,SKU_VALUE,PRODUCT_FACTORY,CATEGORY_FACTORY domain;
    class REPOSITORY_INTERFACE,EVENT_STORE,SEARCH_INDEX_ADAPTER,MEDIA_STORAGE_ADAPTER,MESSAGE_PUBLISHER infrastructure;
```

> The implemented slice of this diagram (entities, Minimal API endpoints,
> Elasticsearch adapter, MediatR event dispatch) is documented in
> [05-api-contract.md](05-api-contract.md); webhook/media/import-export
> components remain planned.
