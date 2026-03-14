# Competitor Analysis Extraction Pipeline

## Goal

This document defines how the product turns a user-submitted URL into a validated competitor analysis payload.

It connects four layers:

- crawl and page collection
- signal extraction
- AI normalization
- schema validation and report rendering

Related files:

- `docs/competitor-report-template.md`
- `schemas/competitor-analysis.schema.json`
- `docs/competitor-analysis-schema.md`

## Pipeline Summary

1. User submits a URL.
2. System canonicalizes the URL and checks reachability.
3. System crawls a limited set of high-value pages.
4. System extracts structured signals from each page.
5. System classifies the site type.
6. AI converts extracted signals into the normalized analysis schema.
7. System validates the payload.
8. Frontend renders the fixed report template.

## Core Product Principle

The system should not send raw HTML from an entire website directly into AI.

Instead:

- crawl only a focused page set
- extract reusable signals first
- pass compact structured inputs to AI
- validate before saving or rendering

This keeps the product cheaper, faster, and more stable.

## Stage 1. URL Intake

### Input

- one user-entered URL

### System actions

- normalize protocol
- resolve redirect if present
- strip tracking parameters where possible
- derive canonical root domain
- verify the page is reachable

### Output

```json
{
  "input_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "root_domain": "example.com",
  "status": "reachable"
}
```

### Failure handling

- if unreachable, show a retryable error
- if blocked, mark as partial analysis unavailable
- if redirected to a social profile or app store, stop and warn the user

## Stage 2. Crawl Scope Selection

### Objective

Collect a small set of pages that most strongly explain the site's business, offer, and conversion flow.

### Default crawl targets

- homepage
- about page
- pricing page
- product or feature page
- category or collection page
- blog or resources page
- contact page

### Crawl rules

- start from homepage only
- prioritize first-party internal links
- cap crawl count for V1 at 5 to 8 pages
- skip login-only areas
- skip checkout/cart/account pages unless needed for commerce signals
- skip infinite archives and faceted filter loops

### URL targeting heuristics

Look for URLs or nav labels matching:

- `about`
- `company`
- `pricing`
- `plans`
- `product`
- `products`
- `feature`
- `features`
- `solution`
- `solutions`
- `shop`
- `store`
- `collection`
- `category`
- `blog`
- `resources`
- `guides`
- `contact`

### Output

```json
{
  "selected_pages": [
    { "url": "https://example.com/", "page_type": "home" },
    { "url": "https://example.com/pricing", "page_type": "pricing" },
    { "url": "https://example.com/features", "page_type": "feature" }
  ]
}
```

## Stage 3. Page Fetch and Snapshot

### Objective

Create a clean per-page snapshot for downstream extraction.

### Capture per page

- final URL
- HTTP status
- page title
- meta description
- canonical URL
- Open Graph tags
- raw HTML
- visible text snapshot
- heading tree
- anchor links
- image metadata

### Optional V2 captures

- rendered DOM after JavaScript
- screenshot
- Core Web Vitals or performance probes

### Output object

```json
{
  "url": "https://example.com/",
  "page_type": "home",
  "title": "Example | Project Management Software",
  "meta_description": "Manage projects faster with Example.",
  "canonical": "https://example.com/",
  "html": "...",
  "visible_text": "...",
  "headings": [],
  "links": [],
  "images": []
}
```

## Stage 4. Deterministic Signal Extraction

### Objective

Extract machine-friendly signals before any AI reasoning.

### Extracted signal groups

- metadata signals
- content structure signals
- conversion signals
- trust signals
- SEO signals
- visual cues
- keyword candidates

### A. Metadata signals

Extract:

- title text
- title pattern across pages
- meta description
- canonical presence
- Open Graph tags
- language tags if present

### B. Content structure signals

Extract:

- H1, H2, H3 hierarchy
- hero section text
- repeated section labels
- navigation items
- footer items
- homepage section order
- internal link clusters

### C. Conversion signals

Extract:

- visible buttons and anchor text
- CTA verbs: buy, start, book, contact, subscribe, learn more
- forms and form labels
- pricing tables
- cart or trial prompts

### D. Trust signals

Extract:

- testimonial blocks
- review language
- client logo strips
- awards, certifications, guarantees
- metrics like user counts or revenue stats
- case study links

### E. SEO signals

Extract:

- presence and uniqueness of H1
- title and meta coverage
- URL depth and cleanliness
- internal link volume
- blog or resource hub presence
- image alt coverage
- structured data snippets
- robots meta tags

### F. Visual cues

V1 should keep this lightweight.

Extract:

- presence of product screenshots
- presence of people or lifestyle imagery
- dominant layout style from DOM patterns
- rough card density

Do not attempt full design critique in extraction.

### G. Keyword candidates

Extract candidate keywords from:

- title
- H1 / H2
- hero copy
- nav labels
- repeated nouns and noun phrases
- category and collection labels
- product and feature names
- blog hub labels

## Stage 5. Site Type Classification

### Objective

Assign the site to the most useful reporting type.

### Allowed types

- `corporate_brand`
- `ecommerce_store`
- `saas_platform`
- `content_media`
- `mixed`
- `unknown`

### Classification inputs

- CTA patterns
- nav labels
- page types discovered
- price presentation style
- presence of add-to-cart or checkout signals
- presence of feature/pricing/demo flows
- publishing or editorial structure

### Simple heuristic examples

- If `add to cart`, product grid, collection pages, and price blocks dominate: `ecommerce_store`
- If feature pages, pricing plans, demo or free trial CTAs dominate: `saas_platform`
- If company/services/contact structure dominates: `corporate_brand`
- If articles, categories, and subscription prompts dominate: `content_media`
- If two modes are equally strong: `mixed`

### Note

Use deterministic heuristics first.
AI can confirm or adjust only when the signals are ambiguous.

## Stage 6. AI Normalization

### Objective

Convert extracted signals into the fixed report schema.

### AI input should include

- selected page snapshots
- deterministic extracted signals
- detected site type
- allowed schema
- field-specific instructions

### AI output should not include

- unsupported fields
- long essays
- claims about traffic or rankings without external evidence
- contradictory site types

### Suggested AI workflow

1. Summarize each page in one short block.
2. Infer site-wide patterns across pages.
3. Fill the normalized schema.
4. Mark every finding with evidence type and confidence.

## Stage 7. Schema Validation

### Objective

Ensure the AI payload is safe to save and render.

### Validation checks

- valid JSON
- schema compliance
- allowed enums only
- required sections populated
- `meta.site_type` and `type_specific.site_type` aligned

### Failure handling

- if one section is invalid, repair or re-run only that section
- if required fields are missing, fall back to short placeholder text
- if type-specific details do not match the site type, downgrade to `unknown` or `mixed`

## Stage 8. Rendering

### Objective

Render only from the normalized payload.

### Frontend rules

- fixed section order
- hide empty cards
- show evidence badge and confidence badge
- only show one type-specific block in V1

## Field Mapping Guide

This section maps schema fields to extraction inputs.

## meta

- `site_name`: title tag, logo alt text, Open Graph site name
- `url`: resolved canonical homepage URL
- `site_type`: classification result
- `analysis_date`: system timestamp
- `pages_crawled`: selected page count
- `language`: html lang, metadata
- `region_focus`: currency, shipping, address, location copy

## executive_summary

- `summary`: AI synthesis from site identity, offer, and messaging
- `business_model`: pricing page, CTA types, product/service pattern
- `primary_conversion_goal`: dominant CTA and funnel path
- `top_findings`: strongest observed or derived signals

## site_identity

- `site_category`: classification + page types
- `business_model`: derived from offer and conversion pattern
- `main_purpose`: homepage hero + CTA + nav emphasis
- `positioning_summary`: headline, subheadline, repeated claims
- `geographic_focus`: location mentions, addresses, shipping regions

## core_offer

- `primary_offer`: hero copy, primary product page, category prominence
- `secondary_offers`: nav items, supporting service sections
- `offer_categories`: category pages, feature clusters, service lines
- `pricing_visible`: visible pricing or plan blocks
- `offer_clarity`: heuristic from directness of hero and nav structure

## messaging

- `headline`: homepage hero H1
- `subheadline`: homepage hero supporting copy
- `value_propositions`: repeated benefits across hero, features, pricing
- `differentiators`: explicit claims like fastest, easiest, trusted by
- `tone_summary`: lexical style, CTA phrasing, visual language
- `message_gaps`: unclear audience, weak proof, vague offer, etc.

## audience

- `primary_segments`: role labels, industry labels, use case wording
- `secondary_segments`: secondary nav or use case pages
- `pain_points`: problem statements in copy
- `job_to_be_done`: concise synthesis of desired user outcome

## conversion

- `primary_cta`: most prominent CTA on homepage
- `secondary_ctas`: supporting CTA set
- `cta_placement_summary`: hero, header, repeat blocks, footer pattern
- `lead_capture_present`: contact form, newsletter form, trial/signup
- `conversion_flow`: step summary from homepage to action page
- `friction_points`: too many steps, unclear next action, buried pricing

## information_architecture

- `main_navigation`: header nav items
- `footer_summary`: footer section grouping
- `key_page_types`: selected page types + discovered clusters
- `homepage_section_order`: ordered homepage section labels
- `internal_linking_style`: shallow vs deep linking, hub patterns

## trust_signals

- `testimonials_present`: testimonial blocks
- `client_logos_present`: logo strips and brand mentions
- `metrics_present`: quantified proof blocks
- `certifications_present`: certifications, awards, guarantees
- `case_studies_present`: case study or customer story pages
- `trust_summary`: synthesis of trust approach
- `signals`: concrete trust artifacts

## seo

- `title_pattern`: title tag format across pages
- `meta_description_usage`: coverage and style
- `heading_structure`: H1/H2 quality and consistency
- `url_structure`: slug patterns and depth
- `content_hub_present`: blog/resources/docs presence
- `internal_linking_depth`: hub and page network complexity
- `technical_signals.image_alt_usage`: alt attribute coverage estimate
- `technical_signals.structured_data_present`: schema markup presence
- `technical_signals.canonical_present`: canonical tag presence
- `technical_signals.open_graph_present`: OG metadata presence
- `technical_signals.robots_meta_notes`: noindex/nofollow or robots hints
- `seo_opportunities`: obvious on-page improvement opportunities

## visual_brand

- `design_tone`: minimal, premium, corporate, playful, editorial, etc.
- `imagery_pattern`: screenshots, product shots, people, lifestyle imagery
- `color_summary`: dominant palette and contrast direction
- `layout_density`: heuristic from section density and card count
- `design_intent`: AI synthesis from layout and imagery cues
- `motion_notes`: only if easily detectable

## keyword_map

- `brand_keywords`: brand name and product names
- `non_brand_keywords`: repeated generic market terms
- `category_keywords`: category labels and taxonomy
- `problem_keywords`: pain-point and intent phrases
- `feature_keywords`: capabilities and module names
- `intent_summary`: transactional vs informational emphasis

## type_specific

### corporate_brand

- `company_intro_style`: about page and hero framing
- `service_lines`: nav/service sections
- `lead_generation_path`: contact or consultation flow
- `culture_or_recruiting_emphasis`: hiring or culture page presence

### ecommerce_store

- `main_categories`: shop categories
- `featured_products_or_collections`: homepage modules and nav clusters
- `discount_strategy`: sale, limited time, bundles, coupons
- `price_anchoring_notes`: strike-through or tier comparison patterns
- `purchase_flow_summary`: product page to cart flow
- `support_signals`: shipping, returns, reviews, guarantees

### saas_platform

- `main_features`: feature pages and feature lists
- `use_cases`: industry/role/use-case pages
- `trial_or_demo_strategy`: CTA and funnel wording
- `pricing_model`: plan structure
- `integration_signals`: integrations, ecosystem, API mentions
- `roi_claims`: time saved, cost reduced, performance claims

### content_media

- `main_topics`: editorial categories
- `publishing_model`: frequency and structure signals
- `audience_capture_strategy`: subscribe, newsletter, membership
- `editorial_tone`: educational, opinionated, newsy, etc.
- `monetization_hints`: ads, sponsored, subscription, affiliate

### mixed

- `primary_mode`: dominant mode
- `secondary_modes`: additional detected modes
- `blend_summary`: why the site is hybrid

## V1 Cost Control Rules

- crawl a maximum of 8 pages
- summarize page text before LLM ingestion
- reuse deterministic extraction wherever possible
- do not run image-heavy analysis by default
- classify early to avoid unnecessary type-specific prompts

## V1 Retry Strategy

If analysis quality is weak:

1. retry page selection
2. retry extraction on missing signals
3. retry only invalid schema sections
4. do not re-run the full pipeline unless earlier stages were wrong

## Suggested Engineering Breakdown

### Backend modules

- URL normalizer
- crawl planner
- page fetcher
- HTML parser
- deterministic extractor
- type classifier
- AI normalizer
- schema validator
- report persistence

### Data artifacts to store

- crawl manifest
- raw page snapshots
- extracted signals
- normalized analysis payload
- report render metadata

## Next Step Recommendation

The next artifact should be one of these:

- prompt design for the AI normalization step
- API spec for `POST /analyze` and `GET /reports/:id`
- frontend wireframe for the report page and input flow

The most practical next step is the API spec, because the extraction pipeline and schema are now defined.
