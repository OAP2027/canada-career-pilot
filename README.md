# CanadaCareerPilot

A fresh, mobile-friendly web workspace for Canadian finance leadership job discovery and application tracking. This is an initial deployable foundation, not a completed job-portal aggregator or automated-application system.

## Current functionality
- Responsive dashboard shell with sign-in / sign-up UI.
- Supabase Auth integration when `config.js` is populated.
- Candidate profile summary and target criteria.
- Application tracker starter UI.
- Server-side Adzuna Canada search endpoint (`/api/jobs`) that requires Vercel environment variables.
- No provider credentials or secret keys are included in this repository.

## Deploy on Vercel
1. Upload the contents of this folder to the root of the private GitHub repository `OAP2027/canada-career-pilot`.
2. Vercel should detect the GitHub commit and deploy automatically. No build command is required; the project uses static files and Vercel serverless functions.
3. In Vercel Project Settings → Environment Variables, add `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` only after obtaining approved Adzuna API credentials. Keep them server-side.
4. In Supabase, copy the Project URL and publishable/anon key. Put those two public values in `config.js`, commit the change, and redeploy. Never use the service-role key in `config.js`.
5. In Supabase SQL Editor, review and run `schema.sql` to create private profile and application tables. RLS policies limit records to the signed-in user.
6. Create accounts through the app sign-up form. If email confirmation is enabled, confirm the email before signing in.

## Important limitations
- Live job search is only wired to Adzuna Canada and remains disabled until approved credentials are configured. Search coverage is not all ten requested portals.
- Job salary filtering keeps undisclosed-salary jobs visible for review; the current API filters known salary values below the selected minimum.
- No automatic applications are submitted. The tracker is a starter UI and does not yet persist application rows to Supabase.
- CV upload, AI tailoring, shared multi-user role management, employer ATS integrations, and persistent application CRUD are not yet implemented.
- Do not bypass CAPTCHA, MFA, employer declarations, or portal restrictions.

## Environment variables
- `ADZUNA_APP_ID` — server-side only
- `ADZUNA_APP_KEY` — server-side only

## Browser configuration
`config.js` accepts the Supabase Project URL and public anon/publishable key only. Do not put any service-role key or provider secret in browser files.
