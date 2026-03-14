# Competitor Analysis MVP Tech Stack and Roadmap

## Purpose

This document defines the recommended MVP tech stack and development roadmap for the homepage-based competitor analysis product.

The product has two distinct needs:

- a polished public website and SaaS-style web app
- a reliable background analysis pipeline for crawling, extraction, and LLM normalization

The stack should optimize for:

- fast MVP delivery
- low infrastructure complexity
- stable structured-output analysis
- future expansion into multi-site comparison and saved workspaces

## Recommended MVP Stack

## 1. Frontend and App Shell

### Recommendation

- Next.js App Router
- TypeScript
- Tailwind CSS

### Why

- One codebase can handle the marketing homepage, app pages, and API routes.
- App Router is the default modern Next.js architecture for layouts, server rendering, and server functions.
- Tailwind is fast to ship with and keeps design iteration quick.

### Use for

- landing page
- analysis input page
- loading/progress page
- report page
- saved reports page

### Notes

- Keep the public homepage and authenticated app in the same repo.
- Use server components by default for data-heavy screens.
- Use client components only where interactivity is needed.

## 2. Backend API Layer

### Recommendation

- Next.js Route Handlers for MVP
- TypeScript

### Why

- The API surface is small in V1.
- Reusing the same app stack reduces setup overhead.
- Frontend and API contracts stay close to the report schema and prompt logic.

### Use for

- `POST /api/analyze`
- `GET /api/analyze/{job_id}`
- `GET /api/reports/{report_id}`
- `GET /api/reports`

### Boundary

- short-lived request/response endpoints stay in the web app
- long-running crawl and analysis work moves to a separate worker

## 3. Database

### Recommendation

- PostgreSQL
- Prisma ORM

### Why

- The product needs relational data: users, reports, jobs, crawl manifests
- JSON payload storage is easy with Postgres JSONB
- Prisma gives type-safe queries and migrations

### Core tables

- `users`
- `analysis_jobs`
- `reports`
- `crawl_pages`
- `extracted_signals`

### Notes

- Store the normalized report payload in JSONB
- Store raw snapshots separately from the final report payload

## 4. Job Queue and Background Processing

### Recommendation

- `pg-boss` on PostgreSQL
- separate Node.js worker process

### Why

- Avoid adding Redis to the MVP just for job queues
- Keep infrastructure small by reusing Postgres
- Analysis jobs are naturally asynchronous and retryable

### Worker responsibilities

- dequeue analysis jobs
- crawl selected pages
- extract deterministic signals
- call the LLM
- validate schema
- persist the final report

### Queue types

- `analyze-site`
- `repair-section`
- `cleanup-expired-data` later

## 5. Crawling and Extraction

### Recommendation

- Playwright for page fetches that need JS rendering
- Cheerio for fast HTML parsing
- optional `@mozilla/readability` for content cleanup where useful

### Why

- Some target sites will be JavaScript-heavy
- Playwright handles modern sites better than plain HTTP fetch
- Cheerio is much faster for DOM parsing once the HTML is captured
- Readability can help produce cleaner text blocks for summaries

### Strategy

- default to a lightweight fetch when possible
- fall back to Playwright for JS-heavy pages or broken HTML snapshots
- parse saved HTML with Cheerio for metadata, headings, nav, CTA, and structure extraction

### V1 crawling limits

- 5 to 8 pages per site
- 1 browser context per job
- no site-wide recursive crawl

## 6. LLM Integration

### Recommendation

- OpenAI API
- structured outputs / schema-constrained JSON generation when possible

### Why

- The product depends on reliable JSON payloads
- schema-constrained output fits the report architecture
- repair flows become simpler when the model can target a known structure

### Responsibilities

- infer `site_type`
- fill the normalized analysis payload
- repair invalid sections if validation fails

### Important rule

- Keep LLM input compact: `page_summaries + extracted_signals + schema`

## 7. Validation

### Recommendation

- JSON Schema validation in the worker

### Why

- Prevent malformed reports from reaching the frontend
- Allow section-level repair instead of full regeneration

### Validation steps

- parse JSON
- validate schema
- check site type alignment
- run repair only on invalid sections

## 8. Authentication

### Recommendation

- add auth only if needed for saved reports in V1
- if auth is required, use a simple hosted auth layer compatible with Next.js

### Practical MVP option

- start without auth for internal/private beta
- add auth before public launch

## 9. Hosting and Deployment

### Recommendation

- deploy the Next.js app on Vercel
- run the worker on a separate always-on service
- use hosted PostgreSQL

### Why

- Vercel is the most natural fit for a Next.js marketing site plus app shell
- the worker should not live inside short-lived web request infrastructure
- separating the worker avoids timeout and concurrency issues

### Deployment shape

- `web`: Next.js app
- `worker`: Node.js process for queue consumption
- `db`: PostgreSQL

### Good MVP hosting combinations

- Vercel + hosted Postgres + Render worker
- Vercel + hosted Postgres + self-hosted Docker worker

## 10. Observability

### Recommendation

- structured app logs
- job-level status logging
- error tracking

### Minimum needs

- web request logs
- worker logs by job id
- prompt/validation failure logs
- crawl failure reason logs

## Suggested Architecture

```text
User Browser
    |
    v
Next.js App (Homepage + App UI + API Routes)
    |
    +--> PostgreSQL (users, jobs, reports, raw data)
    |
    +--> pg-boss queue
                |
                v
        Background Worker
            |
            +--> Crawl target pages
            +--> Extract signals
            +--> Call OpenAI
            +--> Validate JSON schema
            +--> Save report payload
```

## Stack Decision Summary

### Recommended

- Next.js App Router
- TypeScript
- Tailwind CSS
- PostgreSQL
- Prisma
- pg-boss
- Playwright
- Cheerio
- OpenAI structured JSON output
- Vercel for web deployment
- separate worker host

### Avoid in V1

- microservices split across multiple repos
- Redis queue unless job volume demands it
- full-site crawling
- vector database
- semantic search infrastructure
- PDF export in the first build
- side-by-side compare mode before single-site quality is stable

## Build Roadmap

## Phase 0. Foundation

Goal:

- create the implementation base

Deliverables:

- repo setup
- Next.js app scaffold
- TypeScript config
- database setup
- Prisma schema
- environment variable management
- basic layout and route structure

Exit criteria:

- app boots locally
- database connects
- migrations run cleanly

## Phase 1. Report App Skeleton

Goal:

- ship the app shell before the analysis engine

Deliverables:

- homepage
- analyze form page
- loading/progress screen
- report page shell
- saved reports list page
- fake/mock report payload rendering

Exit criteria:

- report template renders from static JSON
- loading and empty states exist

## Phase 2. API and Persistence

Goal:

- make report creation and retrieval real

Deliverables:

- analysis job endpoints
- report endpoints
- job and report database tables
- report persistence
- polling-based progress flow

Exit criteria:

- frontend can submit a URL and receive a queued job
- frontend can poll and fetch saved reports

## Phase 3. Queue and Worker

Goal:

- separate long-running work from web requests

Deliverables:

- pg-boss setup
- worker process
- queue producer in API layer
- job state transitions
- retry policy

Exit criteria:

- jobs can be enqueued, processed, failed, retried, and completed

## Phase 4. Crawl and Extraction Engine

Goal:

- create reliable non-LLM evidence for the model

Deliverables:

- page selection logic
- fetch + render logic
- HTML snapshot storage
- metadata extraction
- CTA extraction
- heading/nav/section extraction
- trust and SEO signal extraction

Exit criteria:

- one URL produces clean `page_summaries` and `extracted_signals`

## Phase 5. LLM Analysis Pipeline

Goal:

- convert extracted signals into the normalized report payload

Deliverables:

- single-pass prompt integration
- schema validation
- section repair flow
- final report save step

Exit criteria:

- one URL can produce a valid final report payload end-to-end

## Phase 6. UX Hardening

Goal:

- make the product usable for beta testers

Deliverables:

- better loading messages
- job timeout handling
- error states
- partial failure handling
- confidence and evidence badges

Exit criteria:

- common crawl and model failures are user-visible and understandable

## Phase 7. Launch Readiness

Goal:

- prepare for external users

Deliverables:

- auth if needed
- rate limits
- simple analytics
- report retention policy
- basic admin monitoring

Exit criteria:

- the app can be used by external testers without manual babysitting

## Recommended Solo-builder Build Order

If one person is building this:

1. Phase 0
2. Phase 1
3. Phase 2
4. Phase 3
5. Phase 4
6. Phase 5
7. Phase 6
8. Phase 7

This order matters because the frontend can be validated with mock payloads before the crawl and LLM layers are finished.

## Practical MVP Scope

Ship V1 when all of the following are true:

- one URL can be submitted from the app
- the job runs asynchronously
- 5 to 8 key pages are analyzed
- one normalized report payload is produced
- the report renders in the fixed template
- reports can be revisited later

Do not wait for:

- compare mode
- PDF export
- share links
- team workspaces
- automated recommendations for ad copy

## Estimated Complexity by Area

Lowest complexity:

- report rendering
- API endpoints
- database persistence

Medium complexity:

- job queue
- crawl planning
- SEO and CTA extraction

Highest complexity:

- handling JS-heavy sites
- producing consistent analysis across site types
- keeping LLM output valid and concise

## Main Risks

### 1. Crawl instability

Some sites block automation, hide content behind JS, or behave differently by region.

Mitigation:

- keep page selection conservative
- store raw snapshots
- support partial analysis

### 2. Overconfident AI output

The model may state inferences too strongly.

Mitigation:

- require evidence types and confidence
- validate outputs
- repair invalid sections

### 3. Infrastructure creep

Adding too many services early will slow the MVP.

Mitigation:

- use Postgres for both app data and queueing first
- keep worker deployment simple

## Recommendation

If the goal is a fast, credible MVP, build this product with:

- Next.js for the website and app
- PostgreSQL + Prisma for persistence
- pg-boss for background jobs
- Playwright + Cheerio for crawling and extraction
- OpenAI structured JSON output for normalized analysis
- Vercel for the web app and a separate worker host

This is the smallest stack that still fits the product honestly.

## Source Notes

These recommendations are informed by the official documentation for:

- Next.js App Router and deployment on Vercel
- Prisma ORM
- Playwright browser automation
- Cheerio HTML parsing
- OpenAI structured outputs
- pg-boss queueing on PostgreSQL
- Render background workers
