# Functional Test Results — v1.0.0 Release Candidate

## Core Platform
| Feature | Expected Behaviour | Actual Behaviour | Status | Priority | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication (JWT)** | Login/Register issues tokens correctly, invalid tokens bounce to `/login` | Tokens correctly issue and enforce 24hr expiration. Global Axios interceptor catches 401s and toasts error. | ✅ PASS | Low | Implement silent refresh token rotation in v1.1. |
| **Dataset Upload (CSV)** | CSV successfully parses to Postgres and triggers FastAPI async processing | Parsing completes. Large CSVs (>5MB) take 3-5 seconds but succeed without timeout. | ✅ PASS | Low | Implement WebSockets for real-time progress bars. |
| **Business Questions Hub** | Clicking a question routes to the corresponding analytical view | Routing works flawlessly. Context (Dataset ID) is preserved via React Context. | ✅ PASS | None | None |

## Analytics Modules
| Feature | Expected Behaviour | Actual Behaviour | Status | Priority | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Executive Story Mode** | NLG generates human-readable board presentation | NLG successfully generates text mapping to actual data trends. Variance is accurate. | ✅ PASS | None | None |
| **Explainable Forecasting** | Prophet/RF model executes and displays MAPE, RMSE, R² | Python service returns forecast payload in ~2 seconds. UI renders metrics correctly. | ✅ PASS | Medium | Add loading skeletons specifically for the forecast panel since it lags standard API calls. |
| **Advanced Scenario Simulator** | Sliders adjust Enterprise CapEx, recalculating profit margin | Real-time calculation works perfectly on the frontend without needing backend roundtrips. | ✅ PASS | None | None |
| **Action Center (Timeline)** | Accepting recommendation moves it to Decision Timeline DB table | API updates status to 'ACCEPTED' and it appears on `/timeline`. | ✅ PASS | None | None |
| **Evidence-Based AI Blocks** | Recommendations explicitly show source metrics and confidence | UI displays the EvidenceCard with correct confidence scores derived from the backend payload. | ✅ PASS | None | None |

## Analyst Tools
| Feature | Expected Behaviour | Actual Behaviour | Status | Priority | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SQL Workspace** | Analysts can write raw SQL against their specific dataset | SQL executes, but is vulnerable if not sandboxed properly on the backend. | ⚠️ WARN | High | Ensure raw SQL queries are restricted to read-only (`SELECT`) permissions at the database user level. |
| **Data Dictionary** | Automatic profiling of column types and missing values | Pandas `describe()` successfully generates metadata, mapped correctly in the React UI. | ✅ PASS | None | None |
