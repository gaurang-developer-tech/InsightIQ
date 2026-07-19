# Architecture & Data Flow

InsightIQ employs a hybrid microservices architecture designed to separate lightweight routing/UI rendering from heavy machine learning and data processing tasks.

## System Diagram

```mermaid
graph TD
    %% Entities
    Client[React Frontend]
    Node[Node.js Backend]
    Python[Python ML Service]
    DB[(PostgreSQL)]
    LLM[Google Gemini API]

    %% Flow
    Client -- "HTTP REST (JSON, JWT)" --> Node
    Node -- "Prisma ORM" --> DB
    
    %% Async ETL
    Client -- "Upload CSV" --> Node
    Node -- "Proxy stream" --> Python
    Python -- "1. Clean & Profile" --> Python
    Python -- "2. Forecast & ML" --> Python
    Python -- "3. Save cleaned data" --> DB
    Python -- "Return insights JSON" --> Node
    Node -- "Save insights" --> DB
    Node -- "Return status" --> Client
    
    %% NLP Flow
    Client -- "Natural Language" --> Node
    Node -- "Proxy /ask" --> Python
    Python -- "Generate SQL" --> LLM
    LLM -- "Raw SQL" --> Python
    Python -- "Execute SQL" --> DB
    DB -- "Results" --> Python
    Python -- "Explain Data" --> LLM
    LLM -- "Business Context" --> Python
    Python -- "Return payload" --> Node
    Node -- "Return UI data" --> Client
```

## Component Responsibilities

### 1. React Frontend (`frontend/`)
- **Technology**: React 18, Vite, Tailwind CSS.
- **Responsibility**: State management, JWT storage, routing, and rendering data via Recharts. 
- **Optimization**: Uses Code Splitting (`React.lazy`) for faster initial loads and aggressive API caching for snappy UI updates.

### 2. Node.js Backend (`backend/`)
- **Technology**: Express, Prisma ORM, JSON Web Tokens.
- **Responsibility**: 
  - Handles authentication and protected routes.
  - Acts as the primary API Gateway for the frontend.
  - Queries the PostgreSQL database for fast, lightweight aggregations (e.g., total revenue, regional groupings).
  - Proxies heavy requests (like CSV uploads or NLP queries) to the Python service.

### 3. Python ML Service (`data-processing/`)
- **Technology**: FastAPI, Pandas, Scikit-learn, Prophet, Google Generative AI.
- **Responsibility**: 
  - **Stateless execution**: Does not maintain long-running state. 
  - **ETL Pipeline**: Receives CSV streams, infers data types, imputes missing values, and bulk inserts into PostgreSQL.
  - **Machine Learning**: Generates 90-day Prophet/Linear regression forecasts and Isolation Forest anomalies on demand.
  - **NLP-to-SQL**: Communicates with the Gemini LLM to translate natural language to executable PostgreSQL queries.
