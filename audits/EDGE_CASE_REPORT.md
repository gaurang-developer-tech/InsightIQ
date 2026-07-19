# Edge Case Testing Report

This document details the application's resilience against abnormal or broken datasets.

## Dataset Integrity Tests

| Test Case | System Response | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- |
| **Empty CSV** | Backend returns 400 Bad Request: "No data found". Frontend toasts error. | ✅ PASS | Validation layer catches empty files before DB insert. |
| **Millions of Rows** | CSV parser streams data, but Python Pandas loads entirely into memory (OOM risk). | ⚠️ WARN | FastAPI will crash if RAM is exceeded. Need chunking or Dask for >5M rows. |
| **Missing Core Columns** | If `revenue` or `date` is missing, Python forecasting fails. Backend returns 400. | ✅ PASS | Analytics require mandatory schema mapping during upload. |
| **Duplicate Rows** | Rows are ingested successfully. Data Dictionary flags high duplication rate. | ✅ PASS | Does not break system, handled analytically. |
| **Wrong Date Formats** | Pandas `to_datetime` attempts coercion. Fails gracefully if completely malformed. | ✅ PASS | Will drop rows where date cannot be parsed. |
| **Negative Revenue/Profit** | Handled natively. Scenario simulator allows negative margins. | ✅ PASS | Valid business scenario (losses). |
| **Extremely Large Numbers** | JavaScript max integer (2^53 - 1) risk in frontend Recharts. | ⚠️ WARN | Numbers over 9 quadrillion will lose precision in UI. Highly unlikely business case. |
| **Special Characters/Emoji** | UTF-8 encoding is preserved through Postgres and React. | ✅ PASS | Tested with `Region: 🌍 Europe`. Rendered perfectly. |
| **Corrupted CSV** | `csv-parser` throws error. Handled by global Express error boundary. | ✅ PASS | Returns 422 Unprocessable Entity. |
| **Very Wide Tables (>200 cols)** | Ingested successfully, but Data Dictionary UI becomes vertically overwhelming. | ⚠️ WARN | Consider pagination or virtualization for the Data Dictionary view. |

## Network Edge Cases
- **Python Service Offline**: Node.js backend handles `ECONNREFUSED` and returns 503 to React. React `EmptyState` and Toast notify user. (✅ PASS)
- **Database Disconnect**: Prisma catches the disconnect and global error handler returns 500. (✅ PASS)
- **JWT Expired mid-session**: Interceptor catches the 401 on next request, clears local storage, routes to `/login`. (✅ PASS)
