# Octa Memory Design

## Goal

`Octa Memory` is a built-in learning layer for OctaScout.

It does not retrain an LLM.
Instead, it stores structured knowledge about website archetypes, page patterns, conversion patterns, and past corrections so OctaScout behaves like a system that has "learned" from many sites.

The purpose is to improve:

- site type classification accuracy
- page type classification accuracy
- funnel selection accuracy
- noise filtering accuracy
- report consistency

## Product Principle

OctaScout should feel intelligent without depending on live LLM reasoning.

The system should work like this:

1. Crawl the site.
2. Extract structural and textual signals.
3. Compare the signals against Octa Memory.
4. Score candidate archetypes.
5. Select the best-fit site type and page model.
6. Render a type-specific report template.
7. Save corrections and outcomes back into Octa Memory.

In short:

- crawl -> extract -> match -> score -> report -> learn

## Core Layers

Octa Memory should have 5 layers.

### 1. Archetype Layer

This defines what kinds of websites OctaScout understands.

Recommended site types:

- `corporate_brand`
- `agency_service`
- `saas_platform`
- `platform_service`
- `marketplace`
- `ecommerce_store`
- `streaming_service`
- `exchange_platform`
- `community`
- `content_media`
- `tool_utility`
- `landing_leadgen`

Each archetype stores:

- name
- description
- business model summary
- expected funnel
- expected CTA patterns
- expected page types
- common false positives

### 2. Signal Layer

This stores the signals that support or weaken each archetype.

Signal groups:

- URL patterns
- page title patterns
- nav/menu patterns
- CTA patterns
- DOM structure patterns
- schema/SEO patterns
- page type patterns
- channel patterns
- trust patterns

Examples:

- `streaming_service`
  - positive: `watch`, `membership`, `profile`, `episodes`, `plans`
  - negative: `help center`, `legal notice`, `support center`

- `community`
  - positive: `게시판`, `가입인사`, `회원등급`, `활동후기`, `club`, `cafe`, `bbs`
  - negative: `회사소개`, `브랜드스토리`, `portfolio`

- `agency_service`
  - positive: `portfolio`, `case study`, `contact`, `consulting`, `branding`
  - negative: `job listing`, `marketplace`, `cart`, `watch`

### 3. Benchmark Layer

This stores labeled example sites used as ground truth.

Examples:

- `saramin.co.kr` -> `platform_service`
- `jobkorea.co.kr` -> `platform_service`
- `netflix.com` -> `streaming_service`
- `coupang.com` -> `ecommerce_store`
- `airbnb.com` -> `marketplace`
- `brunch.co.kr` -> `content_media`
- `dcinside.com` -> `community`
- `gopax.co.kr` -> `exchange_platform`

Each benchmark site stores:

- canonical domain
- expected site type
- expected business model
- expected funnel
- expected page type distribution
- known traps

### 4. Negative Knowledge Layer

This is critical.

It stores patterns that must not be used as primary business signals.

Examples:

- help center pages
- support pages
- FAQ pages
- legal pages
- privacy/terms pages
- account recovery pages
- anti-phishing notice pages
- job posting snippets
- modal/button/nav UI text

This layer prevents:

- `Netflix -> support site`
- `Saramin -> agency`
- `corporate site -> community`

### 5. Feedback Layer

This stores real correction history.

Examples:

- predicted `agency_service`, corrected to `platform_service`
- predicted `corporate_brand`, corrected to `community`
- `help` path caused false classification

This layer is how OctaScout appears to "learn over time".

## Proposed Database Model

### Table: `memory_archetypes`

Purpose:
- master table for site types

Fields:

- `id`
- `slug`
- `name_ko`
- `name_en`
- `description`
- `business_model_summary`
- `default_funnel_json`
- `default_report_template_key`
- `is_active`
- `created_at`
- `updated_at`

### Table: `memory_signal_rules`

Purpose:
- positive and negative scoring rules for each archetype

Fields:

- `id`
- `archetype_id`
- `signal_group`
- `signal_type`
- `pattern`
- `weight`
- `polarity`
- `scope`
- `notes`
- `created_at`
- `updated_at`

Recommended values:

- `signal_group`
  - `url`
  - `title`
  - `meta`
  - `nav`
  - `cta`
  - `dom`
  - `page_type`
  - `trust`
  - `channel`
  - `technical`

- `signal_type`
  - `regex`
  - `keyword`
  - `path_prefix`
  - `dom_selector`
  - `count_threshold`

- `polarity`
  - `positive`
  - `negative`

- `scope`
  - `site`
  - `page`
  - `homepage`

### Table: `memory_page_type_rules`

Purpose:
- rules for classifying page roles before site-level reasoning

Fields:

- `id`
- `page_type_slug`
- `name`
- `url_pattern`
- `title_pattern`
- `dom_pattern`
- `cta_pattern`
- `priority`
- `notes`

Recommended page types:

- `home`
- `listing`
- `detail`
- `content`
- `support`
- `legal`
- `pricing`
- `community_board`
- `company_profile`
- `job_listing`
- `employer_service`
- `streaming_browse`
- `watch_page`

### Table: `memory_benchmarks`

Purpose:
- known labeled sites

Fields:

- `id`
- `domain`
- `site_name`
- `country_code`
- `industry`
- `expected_site_type`
- `expected_business_model`
- `expected_primary_cta`
- `expected_funnel_json`
- `known_noise_patterns_json`
- `notes`
- `created_at`
- `updated_at`

### Table: `memory_benchmark_pages`

Purpose:
- labeled page-level expectations for benchmark sites

Fields:

- `id`
- `benchmark_id`
- `url`
- `expected_page_type`
- `is_primary`
- `notes`

### Table: `memory_false_positive_patterns`

Purpose:
- globally blocked misleading patterns

Fields:

- `id`
- `pattern`
- `pattern_type`
- `applies_to`
- `reason`
- `severity`
- `created_at`
- `updated_at`

Examples:

- `help.netflix.com`
- `/legal`
- `customer support`
- `privacy policy`
- `상세요강`
- `정규직`
- `경력 무관`

### Table: `memory_analysis_feedback`

Purpose:
- store review and correction data from real OctaScout analyses

Fields:

- `id`
- `report_id`
- `domain`
- `predicted_site_type`
- `corrected_site_type`
- `prediction_confidence`
- `feedback_source`
- `feedback_reason`
- `approved`
- `created_at`

### Table: `memory_pattern_overrides`

Purpose:
- hard overrides for known domains or subdomains

Fields:

- `id`
- `domain_pattern`
- `forced_site_type`
- `ignore_paths_json`
- `priority_paths_json`
- `notes`
- `created_at`
- `updated_at`

Examples:

- `netflix.com`
  - ignore: `help.`, `/legal`, `/support`
  - prioritize: `/browse`, `/watch`, `/signup`, `/login`, `/plans`

## Scoring Model

Octa Memory should not use a single classifier.
It should use layered scoring.

### Layer 1: Page Type Scoring

Each crawled page gets a page role.

Inputs:

- URL path
- title
- nav labels
- CTA labels
- DOM signals

Output example:

- `support`
- `legal`
- `job_listing`
- `listing`
- `detail`
- `community_board`
- `pricing`

### Layer 2: Site Type Scoring

After page roles are assigned, site type scores are calculated.

Example score inputs:

- number of `listing` pages
- number of `detail` pages
- number of `support` pages
- login/signup presence
- pricing/subscription presence
- watch/profile presence
- board/review/member pages
- portfolio/case study presence
- cart/checkout presence

Example:

- `community`
  - `community_board` pages +8
  - `가입인사` +5
  - `회원등급` +4
  - external community links +3

- `corporate_brand`
  - `about/company` +6
  - company/contact info +4
  - but `community_board` pages >= 2 -> -8

### Layer 3: Confidence Model

Do not force a hard answer when confidence is weak.

Suggested output:

```json
{
  "top_candidates": [
    { "site_type": "platform_service", "score": 24, "confidence": "high" },
    { "site_type": "community", "score": 11, "confidence": "low" },
    { "site_type": "corporate_brand", "score": 8, "confidence": "low" }
  ]
}
```

UI should show:

- final type
- candidate ranking
- confidence

This feels smarter than overcommitting to a wrong answer.

## Runtime Flow

Recommended runtime pipeline:

1. Crawl pages.
2. Drop blocked/noise pages using `memory_false_positive_patterns`.
3. Classify page types using `memory_page_type_rules`.
4. Compute site type scores using `memory_signal_rules`.
5. Apply domain overrides from `memory_pattern_overrides`.
6. Select final archetype.
7. Use archetype-specific funnel/report template.
8. Save result and raw signals.
9. If corrected later, store in `memory_analysis_feedback`.

## What Should Be Learned Over Time

Octa Memory should not only store labels.
It should accumulate patterns.

Good learning targets:

- domains that redirect to support/legal
- subdomains that should be ignored
- common CTA sets by industry
- common page types by archetype
- recurring false positive text
- archetype-specific funnel corrections

Examples:

- `Netflix`
  - support pages should not define business model
  - `watch`, `join`, `plans`, `profile` strongly indicate streaming

- `Saramin`
  - job detail content is noisy for service extraction
  - `기업서비스`, `지원하기`, `이력서` indicate platform behavior

- `community site`
  - `게시판`, `가입인사`, `회원등급`, `활동후기`, `club`, `bbs`
  - these should beat `company info` if repeated structurally

## Operational Strategy

### Phase 1: Manual Seed

Build initial memory by hand.

Target:

- 10-12 archetypes
- 30-50 signal rules per archetype
- 50 benchmark domains

### Phase 2: Analyst Feedback

When OctaScout is wrong:

- correct the site type
- mark the misleading pages
- store the reason

This becomes feedback data, not just UI correction.

### Phase 3: Pattern Promotion

If the same correction appears repeatedly:

- promote it into a signal rule
- or promote it into a false positive rule
- or add a domain override

This is the real "learning loop".

## Suggested Prisma Models

These do not need to be implemented immediately, but this is the intended shape.

```prisma
model MemoryArchetype {
  id                    String   @id @default(cuid())
  slug                  String   @unique
  nameKo                String
  nameEn                String
  description           String
  businessModelSummary  String
  defaultFunnelJson     Json
  defaultReportTemplate String
  isActive              Boolean  @default(true)
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}

model MemorySignalRule {
  id          String   @id @default(cuid())
  archetypeId String
  signalGroup String
  signalType  String
  pattern     String
  weight      Int
  polarity    String
  scope       String
  notes       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model MemoryPageTypeRule {
  id            String   @id @default(cuid())
  pageTypeSlug  String
  name          String
  urlPattern    String?
  titlePattern  String?
  domPattern    String?
  ctaPattern    String?
  priority      Int      @default(0)
  notes         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model MemoryBenchmark {
  id                    String   @id @default(cuid())
  domain                String   @unique
  siteName              String
  countryCode           String?
  industry              String?
  expectedSiteType      String
  expectedBusinessModel String?
  expectedPrimaryCta    String?
  expectedFunnelJson    Json?
  knownNoisePatterns    Json?
  notes                 String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}

model MemoryAnalysisFeedback {
  id                   String   @id @default(cuid())
  reportId             String?
  domain               String
  predictedSiteType    String
  correctedSiteType    String
  predictionConfidence String?
  feedbackSource       String
  feedbackReason       String?
  approved             Boolean  @default(false)
  createdAt            DateTime @default(now())
}
```

## Immediate Next Steps

Recommended order:

1. Create `memory_archetypes` seed data for the current site types.
2. Add `memory_false_positive_patterns` for help/legal/support noise.
3. Add `memory_benchmarks` for 30 known domains.
4. Replace hardcoded regex blocks gradually with DB-backed rules.
5. Add an internal admin screen to approve corrections.

## Recommended First Benchmark Pack

Start with these.

Format:

- `domain` -> `site_type` `(descriptor)`

Seed list:

- `netflix.com` -> `streaming_service` `(구독형 OTT 스트리밍 서비스)`
- `disneyplus.com` -> `streaming_service` `(구독형 OTT 스트리밍 서비스)`
- `saramin.co.kr` -> `platform_service` `(구인구직 플랫폼)`
- `jobkorea.co.kr` -> `platform_service` `(구인구직 플랫폼)`
- `airbnb.com` -> `marketplace` `(숙박 예약 마켓플레이스)`
- `zigbang.com` -> `marketplace` `(부동산 매물 마켓플레이스)`
- `coupang.com` -> `ecommerce_store` `(종합 이커머스)`
- `29cm.co.kr` -> `ecommerce_store` `(패션·라이프스타일 이커머스)`
- `notion.so` -> `saas_platform` `(협업형 생산성 SaaS)`
- `slack.com` -> `saas_platform` `(팀 커뮤니케이션 SaaS)`
- `brunch.co.kr` -> `content_media` `(작가형 콘텐츠 플랫폼)`
- `dcinside.com` -> `community` `(게시판 중심 커뮤니티)`
- `ibaboclub.com` -> `community` `(회원형 봉사 커뮤니티)`
- `makorang.com` -> `agency_service` `(마케팅·웹 제작 에이전시)`
- `gopax.co.kr` -> `exchange_platform` `(가상자산 거래소)`

## Summary

Octa Memory should be treated as:

- a knowledge base
- a pattern scoring database
- a benchmark corpus
- a correction memory

This is how OctaScout can feel intelligent without depending on live LLM reasoning.
