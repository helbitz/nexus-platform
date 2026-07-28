-- Databases required by the individual Nexus service connection strings.
-- POSTGRES_DB creates "NexusPlatformDb"; these two are created here so that
-- CatalogService (CatalogDb) and OrderService (OrderDb) can connect on startup.
CREATE DATABASE "CatalogDb";
CREATE DATABASE "OrderDb";
