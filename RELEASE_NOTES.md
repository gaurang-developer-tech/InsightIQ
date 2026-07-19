# Release Notes - InsightIQ v1.0.0

**Date:** July 2026
**Release Name:** The Enterprise Pivot (v1.0.0 Production Release)

## Executive Summary
Version 1.0.0 marks the transition of InsightIQ from an exploratory data analysis dashboard into a fully-fledged Enterprise Decision Intelligence System. This release focuses on extracting measurable business value through automated variance analysis, AI-driven recommendations, and financial scenario simulation.

## Major Features
### 1. The Business Questions Hub
A new, question-first landing experience that routes users directly to actionable insights rather than static charts.

### 2. Executive Story Mode
Automated Natural Language Generation (NLG) that synthesizes complex SQL aggregations into human-readable board presentations, explaining *why* revenue shifted and what factors caused the change.

### 3. Action Center & Decision Timeline
A centralized hub for AI-generated strategic recommendations. Accepted recommendations are logged into a vertical timeline, ensuring historical strategic decisions are tracked against financial outcomes.

### 4. Evidence-Based AI
Every recommendation is now backed by an explicitly displayed statistical footprint, ensuring the AI never hallucinates unsupported business advice.

### 5. Explainable Forecasting
The Sales Analytics module now includes a dedicated forecasting panel detailing the winning predictive model (e.g., Prophet, Random Forest), alongside exact MAPE, RMSE, and R² scores.

### 6. Advanced Scenario Simulator
The What-If Simulator has been expanded to simulate the financial impacts of Enterprise CapEx, including launching new products, entering new regions, and hiring sales staff.

## Security & Architecture Upgrades
- **Global Error Handling:** Implemented global Axios interceptors for robust frontend error handling.
- **Security Headers:** Added `helmet` and `express-rate-limit` to the Node.js backend to prevent brute force attacks.
- **Deployment Readiness:** Fully configured for deployment via Vercel (SPA routing) and Render (Infrastructure-as-Code for Node/Postgres/Python).

## Deprecations & Removals
- Removed all static placeholder charts and dummy data.
- Removed legacy `console.error` chains in favor of centralized Toast notifications.
