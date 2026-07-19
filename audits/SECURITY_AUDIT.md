# Security Audit

**Reviewer:** Senior Security Engineer / DevSecOps
**Goal:** Identify vulnerabilities (OWASP Top 10) before public release.

## Authentication & Session Management
- **JWT Implementation:** Tokens are issued with a strict 24-hour expiration (`JWT_EXPIRES_IN="24h"`). The secret is managed via environment variables.
- **Weakness:** The tokens are stored in `localStorage` on the frontend. This exposes them to Cross-Site Scripting (XSS) attacks. 
- **Recommendation:** Refactor auth to use HTTP-Only, Secure cookies to completely neutralize XSS token theft.

## SQL & Command Injection
- **SQL Injection:** All standard API queries utilize Prisma ORM, which inherently parametrizes queries, neutralizing SQLi.
- **Natural Language to SQL:** The Analyst Workspace features a text-to-SQL module. This is extremely dangerous if the generated SQL is executed directly against the database using `prisma.$queryRawUnsafe`.
- **Recommendation:** The database user credential provided to the backend (`DATABASE_URL`) must be strictly limited to `SELECT` privileges only. It should not have `INSERT`, `UPDATE`, or `DROP` capabilities.

## Denial of Service (DoS) & Brute Force
- **Rate Limiting:** `express-rate-limit` is actively deployed on the Node.js backend. IPs are restricted to 200 requests per 15 minutes, neutralizing credential stuffing and brute-force login attempts.
- **Payload Size Limits:** Express body parsers are restricted to `10mb` (`app.use(express.json({ limit: '10mb' }))`), preventing memory exhaustion via massive JSON payloads.

## File Upload Validation
- **CSV/Excel Uploads:** The application accepts file uploads for datasets. 
- **Weakness:** CSV Injection (Formula Injection). If a user uploads a CSV where a cell begins with `=`, `+`, or `@`, and an administrator exports that CSV and opens it in Excel, malicious macros could execute on the admin's machine.
- **Recommendation:** Implement a sanitization step during dataset upload that prepends a single quote `'` to any cell beginning with dangerous formula characters.

## CORS & Headers
- **Helmet:** Deployed successfully. `X-Powered-By` is hidden, and `X-Content-Type-Options: nosniff` is enforced.
- **CORS:** Configured to strictly accept connections from the production frontend (`ALLOWED_ORIGINS` in `.env`), rejecting unauthorized API scraping.

## Verdict: ACCEPTABLE WITH RISKS
The application passes standard security checks. However, storing JWTs in `localStorage` and the theoretical risks of the Natural Language SQL generator mean it should not yet be trusted with PII (Personally Identifiable Information) or HIPAA-compliant data without further hardening.
