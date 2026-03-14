# Competitor Analysis MVP

Homepage-first marketing tool that analyzes a submitted website URL and renders a fixed competitor-analysis report.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- PostgreSQL + Prisma
- pg-boss worker queue
- Playwright + Cheerio
- OpenAI structured JSON output

## Project Layout

- `app/`: marketing site, app pages, and API routes
- `components/`: shared UI building blocks
- `lib/`: shared types, mock data, and service helpers
- `prisma/`: database schema
- `schemas/`: JSON schema contracts
- `worker/`: background analysis worker
- `docs/`: product and technical planning documents

## Quick Start

1. Install dependencies.
2. Copy `.env.example` to `.env`.
3. Run database migrations.
4. Start the Next.js app.
5. Start the worker process.

Example commands:

```bash
npm install
npm run db:generate
npm run db:migrate
npm run dev
npm run worker:dev
```

## Optional SERP Integrations

To show real Google/Naver search-result snapshots inside each report, add these env vars:

```env
GOOGLE_CSE_API_KEY=
GOOGLE_CSE_ENGINE_ID=
NAVER_SEARCH_CLIENT_ID=
NAVER_SEARCH_CLIENT_SECRET=
```

Without them, the report still works and the SERP section will explain which provider is not configured.

## Current State

This repository is bootstrapped with:

- the MVP page structure
- database-backed API routes for analysis jobs and reports
- shared report types and sample fallback data
- Prisma schema
- crawl, extraction, and worker pipeline skeletons

The next implementation step is hardening the worker pipeline, then replacing fallback behavior with fully validated model-backed output in all environments.
