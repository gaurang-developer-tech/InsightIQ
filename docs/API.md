# API Specification

InsightIQ relies primarily on the Node.js API Gateway, which proxies ML workloads to the Python service when necessary.

## Authentication
All `/api/v1/analytics` and `/api/v1/datasets` routes require a Bearer token.
**Header:** `Authorization: Bearer <jwt_token>`

---

## 1. Authentication Routes

### `POST /api/v1/auth/signup`
Creates a new user.
- **Body:** `{ "email": "user@example.com", "password": "password", "fullName": "John Doe" }`
- **Response:** `{ "success": true, "token": "...", "user": { ... } }`

### `POST /api/v1/auth/login`
Authenticates a user.
- **Body:** `{ "email": "user@example.com", "password": "password" }`
- **Response:** `{ "success": true, "token": "...", "user": { ... } }`

---

## 2. Dataset Management Routes

### `POST /api/v1/datasets/upload`
Uploads a CSV or Excel file for processing.
- **Content-Type:** `multipart/form-data`
- **Form Fields:** `file` (Binary)
- **Response:** `{ "success": true, "data": { "id": "uuid", "status": "COMPLETED" } }`

### `GET /api/v1/datasets`
Retrieves all datasets for the authenticated user.

---

## 3. Analytics Routes

*Note: All analytics routes support the following optional query parameters for filtering:*
- `?datasetId=<uuid>`
- `?startDate=2023-01-01`
- `?endDate=2023-12-31`
- `?region=West`
- `?category=Technology`

### `GET /api/v1/analytics/kpi`
Returns top-line metrics.
- **Response:** `{ "totalRevenue": 150000, "totalOrders": 300, "profitMarginPct": 12.5, ... }`

### `GET /api/v1/analytics/trends`
Returns time-series revenue data.
- **Query Params:** `?granularity=daily|monthly|yearly`
- **Response:** `[ { "date": "2023-01-01", "revenue": 500, "orders": 10 } ]`

### `GET /api/v1/analytics/forecast`
Returns the 30/60/90 day cached forecast from the ML layer.
- **Query Params:** `?horizon=90`

### `POST /api/v1/analytics/ask`
Natural language to SQL conversion.
- **Body:** `{ "datasetId": "uuid", "question": "Show me top products" }`
- **Response:**
  ```json
  {
    "query": "SELECT product_name, SUM(amount) FROM sales_data GROUP BY 1",
    "data": [ { "product_name": "A", "sum": 500 } ],
    "explanation": "Product A is your top performer.",
    "chartType": "bar"
  }
  ```

---

## 4. Internal Python Service Routes (Not Exposed to Frontend)

### `POST /process-csv`
Receives a raw CSV stream from Node.js, cleans it, runs ML inference, and saves to PostgreSQL.

### `POST /ask`
Accepts a natural language query, validates schema, queries Gemini, runs SQL, and returns the visualization payload to Node.js.
