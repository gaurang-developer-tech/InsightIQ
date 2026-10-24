<div align="center">
  
# 📊 InsightIQ
**Enterprise Decision Intelligence, Root-Cause Analytics & AI Business Simulation Copilot**

[![React](https://img.shields.io/badge/React-Vite_Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express_API-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-Analytics_Engine-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma_ORM-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.prisma.io/)
[![Gemini AI](https://img.shields.io/badge/GenAI-NLP_%26_Executive_Briefs-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)
[![Render](https://img.shields.io/badge/Render-Cloud_Backend-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://render.com/)

> **InsightIQ is a full-stack Decision Intelligence platform designed to bridge the gap between passive BI dashboards and actionable executive decisions.** 
> It combines a high-concurrency Node.js/Prisma API layer with a deterministic Python statistical engine and Generative AI to automate anomaly detection, root-cause diagnostics, predictive forecasting, and "What-If" scenario simulations.

---

## 🚀 The Core Innovation: "From Passive Dashboards to Active Decisions"

Traditional Business Intelligence tools show *what* happened, leaving analysts to manually hunt for *why* it happened and executives guessing *what to do next*. Conversely, passing raw enterprise CSVs directly to an LLM results in mathematical hallucinations and zero auditability.

**InsightIQ solves this via a Hybrid Quantitative + Generative Architecture.**

Every uploaded dataset is first processed through a deterministic **12-module Python Statistical Pipeline** (`data-processing/src/modules/`) that computes exact statistical profiles, anomalies, time-series forecasts, and root-cause drivers. Only verified mathematical outputs are passed to the AI layer (`AskAI.jsx`, `nlp.py`, `executive.py`) to synthesize boardroom-ready narratives, tracked end-to-end inside an auditable **Decision Timeline**.

> **Crucially, InsightIQ is engineered to production standards—complete with formal Security, Performance, Edge-Case, and Hiring Manager Audit certifications (`audits/`) and 6 real-world business case studies (`case_studies/`).**

---

## ⚡ Technical Architecture

InsightIQ decouples high-throughput API routing from heavy quantitative computation using a 3-tier polyglot architecture.

```mermaid
flowchart TB
    classDef ui fill:#0f172a,stroke:#38bdf8,color:#fff,rx:8px
    classDef node fill:#1e3a8a,stroke:#fff,color:#fff,rx:8px
    classDef py fill:#047857,stroke:#fff,color:#fff,rx:8px
    classDef db fill:#336791,stroke:#fff,color:#fff,rx:8px

    subgraph "Frontend Layer (React + Vite + TailwindCSS)"
        ExecUI["👔 Executive & Story Views\n(Executive.jsx / ExecutiveStory.jsx)"]:::ui
        AnalystUI["📈 Domain Workspaces\n(Sales | Customer | Product | Regional)"]:::ui
        SimUI["🎛️ Scenario & Action Studio\n(ScenarioAnalysis.jsx / ActionCenter.jsx)"]:::ui
        AskUI["🤖 Conversational BI & Timeline\n(AskAI.jsx / DecisionTimeline.jsx)"]:::ui
    end

    subgraph "Backend API Gateway (Node.js + Express)"
        Middleware["🛡️ Security & Traffic Layer\n(auth.js | rateLimit.js | validation.js)"]:::node
        Controllers["🔌 REST Controllers\n(analytics | datasets | decisions | insights)"]:::node
        Services["⚙️ Business Logic & Prisma Client\n(analyticsService.js | datasetService.js)"]:::node
    end

    subgraph "Quantitative & AI Engine (Python Data-Processing)"
        Prep["🧹 Ingestion & Profiling\n(cleaning.py | preprocessing.py | profiling.py)"]:::py
        Diag["🔍 Diagnostics & Root Cause\n(statistics.py | anomaly.py | root_cause.py)"]:::py
        Pred["🔮 Predictive & What-If Engine\n(forecasting.py | scenario.py)"]:::py
        GenAI["🧠 NLP & Executive Synthesis\n(nlp.py | executive.py | report_generator.py)"]:::py
    end

    subgraph "Persistence Layer"
        Postgres[("🐘 PostgreSQL + Prisma ORM\n(schema.prisma / init.sql)")]:::db
    end

    %% Connections
    ExecUI & AnalystUI & SimUI & AskUI <-->|REST API / JWT| Middleware
    Middleware --> Controllers --> Services
    Services <-->|Prisma ORM| Postgres
    Services <-->|Dataset & Job Dispatch| Prep
    Prep --> Diag --> Pred --> GenAI
    GenAI -->|Structured JSON Insights & PDF Reports| Services
```

### 1. 12-Module Quantitative & AI Engine (`data-processing/src/modules/`)
- **Automated Data Hygiene (`cleaning.py`, `preprocessing.py`, `profiling.py`):** Automatically detects schema types, imputes missing values, normalizes distributions, and scores dataset quality upon ingestion.
- **Statistical & Root-Cause Diagnostics (`statistics.py`, `anomaly.py`, `root_cause.py`):** Identifies multi-dimensional outliers and isolates the exact underlying variables driving revenue drops or cost spikes.
- **Predictive Forecasting & What-If Simulation (`forecasting.py`, `scenario.py`):** Runs time-series projections and multi-variable sensitivity simulations (e.g., price elasticity, discount impact, inventory shocks).
- **Executive Narrative & Report Generation (`executive.py`, `nlp.py`, `report_generator.py`):** Translates statistical evidence into natural-language executive briefs and downloadable PDF reports.

### 2. Enterprise Node.js & Prisma Backend (`backend/src/`)
- **Layered MVC + Service Architecture:** Clean separation across `routes/`, `controllers/`, and `services/` (`analytics`, `datasets`, `decisions`, `insights`, `upload`, `users`).
- **Production Middleware Suite (`middleware/`):** Hardened with JWT authentication (`auth.js`), request rate-limiting (`rateLimit.js`), payload schema validation (`validation.js`), centralized error handling (`errorHandler.js`), and structured logging (`logging.js`).

### 3. Role-Based Decision Workspaces (`frontend/src/pages/`)
- **Executive Suite:** High-level KPI synthesis (`Executive.jsx`), narrative data storytelling (`ExecutiveStory.jsx`), and recruiter-ready showcase mode (`PortfolioMode.jsx`).
- **Deep-Dive Domain Analytics:** Dedicated workbenches for `SalesAnalytics.jsx`, `CustomerAnalytics.jsx`, `ProductAnalytics.jsx`, `RegionalAnalytics.jsx`, and `AnalystWorkspace.jsx`.
- **Action & Simulation Loop:** Interactive sliders for financial modeling (`ScenarioAnalysis.jsx`), natural-language querying (`AskAI.jsx`, `QuestionsHub.jsx`), task execution (`ActionCenter.jsx`), and historical decision auditing (`DecisionTimeline.jsx`).

---

## 📂 Repository Structure

```text
InsightIQ/
├── backend/                  # Node.js + Express + Prisma API Gateway
│   ├── prisma/               # Database schema (schema.prisma) & data seeder (seed.js)
│   └── src/
│       ├── controllers/      # Route handlers (analytics, auth, dataset, decisions, insights)
│       ├── middleware/       # Auth, rate-limiting, validation, logging & error handling
│       ├── routes/           # Modular REST API endpoint definitions
│       ├── services/         # Core business logic & DB orchestration
│       └── utils/            # JWT, Prisma client, custom errors & validators
├── data-processing/          # Python Quantitative & AI Processing Engine
│   └── src/
│       ├── modules/          # 12 core engines (anomaly, forecasting, root_cause, scenario, nlp, etc.)
│       ├── processor.py      # Pipeline orchestrator
│       └── main.py           # Python service entry point
├── frontend/                 # React + Vite + TailwindCSS Client
│   └── src/
│       ├── components/       # UI primitives (KPICard, EvidenceCard, InsightPanel, ChartCard)
│       ├── contexts/         # Global AuthContext & FilterContext state
│       └── pages/            # 16 specialized analytical & executive views
├── case_studies/             # 6 end-to-end business analytics case studies
├── audits/                   # Security, Performance, Edge-Case & UI/UX audit reports
└── docs/                     # Architecture, API, Database & Deployment documentation
```

---

## 🛠️ Tech Stack

| Domain | Technology | Purpose |
|---|---|---|
| **Frontend** | React (Vite), TailwindCSS | 16 interactive analytical workspaces, dynamic charts & KPI storytelling |
| **Backend API** | Node.js, Express.js | RESTful API gateway, JWT auth, rate-limiting & job orchestration |
| **Database & ORM** | PostgreSQL, Prisma ORM | Type-safe relational persistence for datasets, insights & decision logs |
| **Data Science Core** | Python (`data-processing`) | Anomaly detection, root-cause analysis, forecasting & scenario math |
| **GenAI & NLP** | Gemini API / NLP Engine | Conversational BI (`AskAI`), automated executive stories & PDF reports |
| **Cloud & DevOps** | Vercel & Render (`render.yaml`) | Production cloud deployment with documented QA & security audits |

---

## 📈 Included Business Case Studies & Engineering Audits

Unlike standard portfolio projects, InsightIQ is validated against real-world business scenarios (`case_studies/`) and rigorous engineering benchmarks (`audits/`):
- **6 Business Case Studies:** *Retail Profit Decline*, *Customer Segmentation*, *Discount Analysis*, *Inventory Optimization*, *Regional Sales Optimization*, and *Executive Performance Review*.
- **11 Engineering Audits:** Verified across `SECURITY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `EDGE_CASE_REPORT.md`, `DATA_ANALYST_REVIEW.md`, and `HIRING_MANAGER_REVIEW.md`.

---

## ⚙️ Local Setup & Installation

Due to proprietary reasons and to prevent unauthorized deployments during the placement drive, production `.env` credentials and live API keys are omitted. Configuration schemas are provided in `.env.example` and `backend/.env.example`, and a built-in **Portfolio Mode** (`PortfolioMode.jsx`) allows instant exploration on the live link.

*Note for Recruiters: The full source code and architectural documentation (`docs/`) are available here for review, and the live application can be accessed via the link on my resume.*

---

> ⚠️ **Notice for Recruiters & Placement Officers:** 
> This repository is the original, independent work of **Gaurang Ranjan Singh**. Due to instances of other candidates cloning repositories for their own resumes during the placement drive, please verify original authorship by checking the **Commit History**, which demonstrates continuous development by me.

</div>

---
*Designed for Quantitative Rigor. Built to Drive Executive Decisions.*
