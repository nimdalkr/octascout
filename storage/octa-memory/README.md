# Octa Memory Seed Files

This folder stores seed-ready data for Octa Memory.

Files:

- `archetypes.json`: master site-type definitions
- `benchmarks.json`: labeled benchmark domains
- `false-positive-patterns.json`: patterns to suppress
- `domain-overrides.json`: known per-domain crawl/classification overrides

These files are designed to be imported into future Prisma tables:

- `memory_archetypes`
- `memory_benchmarks`
- `memory_false_positive_patterns`
- `memory_pattern_overrides`

Current purpose:

- keep Octa Memory knowledge in version control
- provide seed data before DB tables are implemented
- give OctaScout a stable benchmark set and noise filter set

Labeling rules:

- Use one canonical `site_type` per domain, even if the domain could fit multiple business models.
- Prefer the dominant user journey over edge cases.
- `coupang.com`, `musinsa.com`, and `kurly.com` are treated as `ecommerce_store`.
- `11st.co.kr`, `gmarket.co.kr`, `auction.co.kr`, and `interpark.com` are treated as `marketplace`.
- `slack.com`, `zoom.us`, and `teams.microsoft.com` are treated as `saas_platform`.
- `tistory.com` is treated as `platform_service`, not `content_media`.
- `inquivix.com` and `waterbecorp.com` are treated as `agency_service`, not `landing_leadgen`.
- `youtube.com` is treated as `streaming_service` for Premium and watch-flow detection.

Seed usage:

- `benchmarks.json` provides benchmark priors and expected descriptor or funnel hints.
- `domain-overrides.json` is reserved for domains that repeatedly misclassify or need crawl path control.
- `false-positive-patterns.json` suppresses UI noise, legal pages, support pages, and known misleading fragments.
