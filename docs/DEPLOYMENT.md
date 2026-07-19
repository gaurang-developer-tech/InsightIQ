# Deployment & Environment Guide

InsightIQ is designed to be deployed as a multi-container Docker application or via traditional PaaS providers (e.g., Vercel + Render + Heroku).

## Environment Variables

### Node.js Backend (`backend/.env`)
```env
# Server Port
PORT=5000

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/insightiq?schema=public"

# Authentication
JWT_SECRET="your_super_secret_jwt_key_here"
JWT_EXPIRES_IN="24h"

# Connections
PYTHON_SERVICE_URL="http://localhost:8000"
FRONTEND_URL="http://localhost:5173"
```

### Python ML Service (`data-processing/.env`)
```env
# Database (Same as Node.js)
DATABASE_URL="postgresql://user:password@localhost:5432/insightiq?schema=public"

# AI Capabilities
GEMINI_API_KEY="your_google_gemini_api_key"
```

### React Frontend (`frontend/.env`)
```env
VITE_API_URL="http://localhost:5000"
```

---

## Deployment Strategy (Docker Compose)

The recommended deployment method for enterprise environments is `docker-compose`. 

### Dockerfile (Node.js)
Use the official `node:18-alpine` image. Ensure `npx prisma generate` runs during the build step.

### Dockerfile (Python)
Use `python:3.11-slim`. 
Install system dependencies required for Scikit-learn and psycopg2:
`apt-get update && apt-get install -y gcc libpq-dev`
Run via Gunicorn: `gunicorn src.main:app -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000`

### Dockerfile (Frontend)
Use a multi-stage build. 
1. `node:18-alpine` to `npm run build`
2. `nginx:alpine` to serve the `dist/` directory on port 80.

## CI/CD Pipeline (GitHub Actions)
1. **Linting & Tests**: Run `npm run lint` and `pytest` on PRs to `main`.
2. **Build**: Build Docker images and push to AWS ECR / Docker Hub.
3. **Deploy**: SSH into the production EC2 instance, pull the latest images, and `docker-compose up -d`.
