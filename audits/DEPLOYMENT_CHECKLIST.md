# Deployment Validation Checklist

**Goal:** Ensure InsightIQ is ready for a zero-downtime production launch across Vercel (Frontend) and Render (Backend/DB/Python).

## 1. Production Build Verification
- [ ] **Frontend (`npm run build`)**: Vite successfully compiles `index.html` and chunks without unhandled React errors.
- [ ] **Node Backend (`npm start`)**: The Node server successfully binds to the `PORT` environment variable and connects to Prisma.
- [ ] **Python Engine (`uvicorn`)**: FastAPI successfully starts, exposing `/docs` and the root endpoints without import errors.

## 2. Infrastructure Configuration
- [ ] **`render.yaml`**: Ensure `envVars` specifically match the production secrets (especially `JWT_SECRET` and `DATABASE_URL`).
- [ ] **`vercel.json`**: Ensure SPA routing rewrites are correctly targeting `/index.html`.
- [ ] **PostgreSQL (Neon/Render)**: Database provisioned. Verify that `npx prisma db push` has successfully built the tables.

## 3. Environment Variables (Live)
- [ ] `VITE_API_URL` -> Points to `https://insightiq-backend.onrender.com`
- [ ] `PYTHON_SERVICE_URL` -> Points to `https://insightiq-python.onrender.com`
- [ ] `ALLOWED_ORIGINS` -> Includes `https://insightiq-frontend.vercel.app`

## 4. Health & Resilience
- [ ] Ping `https://insightiq-backend.onrender.com/api/v1/health`. Ensure it returns `database: connected`.
- [ ] Attempt a login with wrong credentials. Verify a 401 response and a Toast notification on the frontend.
- [ ] Verify standard user registration issues a JWT that is accepted by subsequent requests.
