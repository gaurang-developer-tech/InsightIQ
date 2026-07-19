# Production Testing Checklist

Before executing a final push to production, verify the following elements:

## Frontend & UI
- [ ] Ensure the application builds successfully without warnings (`npm run build`).
- [ ] Verify `EmptyState` appears correctly when filtering for a dataset that doesn't exist.
- [ ] Verify Toast notifications appear when simulating a 500 error or network disconnect.
- [ ] Check responsive behavior on mobile (Tailwind `md:` and `lg:` classes).
- [ ] Ensure all routing paths correctly highlight active states in the Sidebar.

## API & Backend
- [ ] Ensure `/api/v1/health` returns `database: 'connected'`.
- [ ] Verify rate limiting engages after 200 requests to the auth endpoints.
- [ ] Confirm CORS configuration allows the specific production frontend URL.
- [ ] Check that JWT expiration forces a redirect to the `/login` page.

## Intelligence Layer (Python)
- [ ] Confirm Python FastAPI binds correctly to the PORT environment variable.
- [ ] Verify that Prophet and Scikit-Learn libraries are correctly specified in `requirements.txt`.
- [ ] Check that large dataset processing does not throw memory timeout errors (test with a 50MB CSV if possible).

## Deployment & Config
- [ ] Verify all environment variables in `.env.example` are present in the Render/Vercel dashboards.
- [ ] Confirm `vercel.json` rewrite rules properly handle React Router SPA navigation on refresh.
- [ ] Ensure `render.yaml` executes `npx prisma generate` and `npx prisma db push` during the build phase.
