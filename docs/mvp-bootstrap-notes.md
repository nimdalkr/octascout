# MVP Bootstrap Notes

This repository now includes a code skeleton for the recommended MVP stack.

## Added folders

- `app/`
- `components/`
- `lib/`
- `prisma/`
- `worker/`

## What is real vs mock right now

Real:

- route structure
- project config
- database-backed API handlers
- Prisma schema
- worker queue entrypoints
- crawl planning and deterministic extraction modules
- single-pass analysis pipeline with OpenAI-or-heuristic fallback
- shared report types

Mixed / fallback:

- sample report for local UI fallback before DB setup
- report page fallback when `DATABASE_URL` is not configured
- heuristic payload generation when `OPENAI_API_KEY` is not configured

## Immediate next build tasks

1. Install dependencies and generate Prisma client.
2. Run the first Prisma migration.
3. Start PostgreSQL and the background worker.
4. Exercise the queue end-to-end with a real local job.
5. Harden crawl failures, timeouts, and partial-page handling.
6. Improve section-level repair and payload validation visibility.
