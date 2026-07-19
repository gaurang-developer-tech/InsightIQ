<div align="center">
  <img src="https://via.placeholder.com/150?text=InsightIQ" alt="InsightIQ Logo" width="150" height="150">
  
  # InsightIQ
  ### Enterprise Decision Intelligence Platform
  
  [![React](https://img.shields.io/badge/React-18-blue.svg)](https://reactjs.org/)
  [![Node.js](https://img.shields.io/badge/Node.js-18-green.svg)](https://nodejs.org/)
  [![Python](https://img.shields.io/badge/Python-3.10-yellow.svg)](https://python.org/)
  [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue.svg)](https://postgresql.org/)
  [![Prisma](https://img.shields.io/badge/Prisma-5-black.svg)](https://prisma.io/)
</div>

<br/>

InsightIQ is not a standard business intelligence dashboard. It is an **AI-driven Decision Intelligence System** engineered to process raw enterprise data, execute automated variance analysis, simulate what-if financial scenarios, and generate C-suite strategic recommendations.

## 🚀 Key Features

- **Automated Executive Storytelling:** Natural language generation converts complex SQL aggregations into human-readable board presentations.
- **Natural Language AI Engine:** Query your datasets in plain English using our Google Gemini integration, which translates your questions directly into executed SQL queries with built-in cost-control guardrails.
- **Predictive Model Tournament:** Automatically trains and evaluates Prophet, Random Forest, and Linear Regression models to select the most accurate forecast for your dataset.
- **Interactive Business Simulator (What-If Analysis):** Adjust price elasticity, discount rates, and enterprise CAPEX to instantly simulate downstream impacts on profit margins using real historical baselines.
- **Evidence-Based Recommendations:** Every AI-generated strategic recommendation is backed by a verifiable SQL footprint and statistical confidence score.
- **Analyst Sandbox:** Integrated SQL editor, Data Dictionary, and Correlation Matrices for deep-dive exploratory data analysis (EDA).
- **Robust ETL Pipeline:** Secure file uploading, automatic data sanitation (handling string-dates and numeric conversions), profiling, and validation for high-quality analytics.
- **Secure User Management:** Full authentication flow with JWT tokens, detailed user profiles (company, age, etc.), and secure password rotation mechanisms.

---

## 🏗️ Technical Architecture

InsightIQ utilizes a decoupled microservices architecture to handle heavy machine learning workloads without blocking API requests.

1. **Frontend:** React + TailwindCSS + Recharts (Vite)
2. **API Gateway:** Node.js + Express + Prisma (Handles authentication, API rate limits, user management, and persistence)
3. **Intelligence Layer:** Python + FastAPI + Pandas + Scikit-Learn + Google Gemini (Stateless ML & NLP engine)
4. **Database:** PostgreSQL

---

## 💼 Case Studies
Review our generated case studies to see how InsightIQ solves real-world enterprise problems:
- [Reversing Retail Profit Decline](case_studies/retail_profit_decline.md)
- [Regional Sales Optimization](case_studies/regional_sales_optimization.md)
- [Customer Segmentation](case_studies/customer_segmentation.md)
- [Inventory Optimization](case_studies/inventory_optimization.md)
- [Discount Analysis](case_studies/discount_analysis.md)
- [Executive Performance Automation](case_studies/executive_performance_review.md)

---

## 🛠️ Installation & Setup

### 1. Database Setup
```bash
# Create a local postgres database
createdb business_dashboard

# Copy env files
cp backend/.env.example backend/.env
```

### 2. Backend (Node.js)
```bash
cd backend
npm install
npx prisma db push
npx prisma generate
npm run dev
```

### 3. Intelligence Layer (Python)
Make sure you provide the `DATABASE_URL` and `GEMINI_API_KEY` in `data-processing/.env` before starting the server.
```bash
cd data-processing
python -m venv venv
source venv/bin/activate  # Or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
uvicorn src.main:app --reload --port 8000
```

### 4. Frontend (React)
```bash
cd frontend
npm install
npm run dev
```

---

## 📜 License
This project is licensed under the MIT License - see the LICENSE file for details.
