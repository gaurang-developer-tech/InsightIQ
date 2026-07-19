# Database Schema & ERD

InsightIQ uses PostgreSQL, managed via Prisma ORM.

## Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ DATASET : uploads
    DATASET ||--o{ SALES_DATA : contains
    DATASET ||--o{ FORECAST : generates
    DATASET ||--o{ BUSINESS_INSIGHT : generates

    USER {
        String id PK
        String email
        String password
        String fullName
        String role
        DateTime createdAt
        DateTime updatedAt
    }

    DATASET {
        String id PK
        String userId FK
        String name
        String status "PENDING | PROCESSING | COMPLETED | FAILED"
        Int rowCount
        Json metadata
        String errorMessage
        DateTime createdAt
        DateTime updatedAt
    }

    SALES_DATA {
        String id PK
        String datasetId FK
        DateTime date
        String customerId
        String productCategory
        String subCategory
        String productName
        String region
        String country
        String city
        String state
        Float amount "Revenue"
        Float quantity
        Float discount
        Float profit
        Float shippingCost
        String orderPriority
    }

    FORECAST {
        String id PK
        String datasetId FK
        Int horizonDays
        String modelUsed
        Json forecastData "Array of daily predictions"
        Float mape
        String trend
        DateTime generatedAt
    }

    BUSINESS_INSIGHT {
        String id PK
        String datasetId FK
        String insightType "TOP_PRODUCTS, ANOMALIES, ROOT_CAUSE, etc"
        Json payload
        DateTime generatedAt
    }
```

## Table Design Decisions

1. **`sales_data` denormalization**: Due to the OLAP/Analytics nature of the platform, `sales_data` is highly denormalized. Instead of having separate tables for `Customer`, `Product`, and `Geography`, they are flattened into a single fact table. This drastically speeds up grouping, aggregation, and timeseries querying for the dashboard.
2. **`forecast` & `business_insight` separation**: ML outputs take a long time to compute (up to 30s for large files). They are computed *once* during dataset upload and cached as JSON blobs in these tables. The frontend simply fetches the precomputed results.
