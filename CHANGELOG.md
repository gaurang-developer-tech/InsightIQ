# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-07-17

### Added
- **QuestionsHub**: New landing page focusing on natural language business questions.
- **ExecutiveStory Mode**: NLG-driven automated board presentations.
- **ActionCenter & DecisionTimeline**: A full suite for managing, tracking, and verifying AI-generated strategic recommendations.
- **Explainable Forecasting**: Transparent AI metrics (MAPE, RMSE, R²) built directly into the Sales Analytics UI.
- **Scenario Simulator Enterprise Inputs**: Added New Products, New Regions, and Sales Staff vectors to the what-if engine.
- **Security Enhancements**: Integrated `helmet`, `express-rate-limit`, and global Axios interceptors with `react-hot-toast`.
- **Production Artifacts**: Added `render.yaml`, `vercel.json`, and `.env.example` for CI/CD readiness.
- **Case Studies**: Generated 6 professional markdown case studies under `/case_studies`.

### Changed
- Refactored `api.js` to utilize a unified global error interceptor instead of scattered `console.error` catches.
- Updated `index.html` with a professional SVG favicon and SEO meta tags.
- Migrated all placeholder empty states to use the centralized `EmptyState.jsx` component.

### Removed
- Removed all instances of `dummyData`, `mockData`, and hardcoded placeholder statistics.
- Removed legacy `console.log` and `console.error` statements from production UI components.
