# Competitor Analysis Schema Guide

## Purpose

This document explains the normalized JSON payload used by the competitor analysis tool.

The payload has one job:

- accept extracted and inferred analysis data from AI
- validate it against a stable contract
- render it into the fixed report template without custom view logic per report

Schema file:

- `schemas/competitor-analysis.schema.json`

## Design Rules

- The payload must be report-first, not crawl-first.
- Every top-level object maps to a visible report section.
- Use short, structured values over long prose.
- Record uncertainty explicitly.
- Keep type-specific data isolated under `type_specific`.

## Top-Level Structure

```json
{
  "meta": {},
  "executive_summary": {},
  "site_identity": {},
  "core_offer": {},
  "messaging": {},
  "audience": {},
  "conversion": {},
  "information_architecture": {},
  "trust_signals": {},
  "seo": {},
  "visual_brand": {},
  "keyword_map": {},
  "type_specific": {},
  "final_insights": {}
}
```

## Field Intent By Section

### meta

Used by:

- report header
- saved report list
- filtering and sorting

Important notes:

- `site_type` should be the system's best current classification.
- `analysis_date` should be ISO 8601.
- `analyzed_pages` should only include pages actually used in analysis.

### executive_summary

Used by:

- report hero summary block

Important notes:

- `summary` should be one sentence.
- `top_findings` should be high-signal findings only, ideally 3.

### site_identity

Used by:

- site definition cards

Important notes:

- `main_purpose` answers what the website is trying to get the user to do.
- `positioning_summary` should describe how the brand frames itself.

### core_offer

Used by:

- primary offer and category cards

Important notes:

- `primary_offer` should be a single best answer.
- `offer_clarity` is a UX judgment for how easy the offer is to understand.

### messaging

Used by:

- headline, value proposition, differentiation cards

Important notes:

- `headline` and `subheadline` can be direct text or trimmed text.
- `message_gaps` should capture missing or weak messaging, not design issues.

### audience

Used by:

- target audience and pain point cards

Important notes:

- audience segments are usually inferred, so confidence matters.
- `job_to_be_done` should be written as a concise user outcome.

### conversion

Used by:

- CTA, conversion path, friction cards

Important notes:

- `primary_cta` should reflect the most prominent action.
- `lead_capture_present` is true if the site visibly collects user info for follow-up.

### information_architecture

Used by:

- navigation and homepage flow cards

Important notes:

- `homepage_section_order` should be short labels, not full copied sections.
- `internal_linking_style` should summarize how pages connect, not list all links.

### trust_signals

Used by:

- social proof and authority cards

Important notes:

- booleans capture quick UI state.
- `signals` should hold the actual useful details.

### seo

Used by:

- metadata, heading structure, technical SEO cards

Important notes:

- this section is limited to observable on-page and structural SEO.
- do not write ranking or traffic claims here without external sources.

### visual_brand

Used by:

- visual style cards

Important notes:

- describe the dominant pattern, not every design detail.
- keep this section qualitative and concise.

### keyword_map

Used by:

- keyword and search-intent cards

Important notes:

- this is inferred from visible content and structure.
- not every keyword needs to be exact-match SEO terminology.

### type_specific

Used by:

- one conditional section depending on site type

Important notes:

- `site_type` should align with `meta.site_type`.
- only one type-specific object should be active for a V1 report.

### final_insights

Used by:

- closing cards and summary export blocks

Important notes:

- keep strengths and weak spots actionable.
- `open_questions` should be useful unknowns, not filler.

## Shared Reusable Objects

### evidence_item

Use this for findings that need traceability.

```json
{
  "label": "Strong trust emphasis",
  "detail": "The homepage repeatedly uses customer logos and case study links.",
  "evidence_type": "derived",
  "confidence": "high",
  "source_pages": [
    "https://example.com/"
  ]
}
```

When to use:

- top findings
- value propositions
- differentiators
- pain points
- friction points
- trust signals
- SEO opportunities
- strengths and weaknesses

### keyword_item

Use this for keyword groups that need intent tagging.

```json
{
  "keyword": "project management software",
  "intent": "category",
  "evidence_type": "observed",
  "confidence": "high",
  "supporting_signals": [
    "title tag",
    "hero headline",
    "pricing page"
  ]
}
```

### cta_item

Use this for visible actions that drive conversion.

```json
{
  "text": "Start free trial",
  "type": "trial",
  "placement": "hero",
  "target_url": "https://example.com/signup",
  "notes": "Repeated in header and pricing sections"
}
```

## Rendering Conventions

- Empty arrays are allowed.
- Avoid null unless the application explicitly needs it.
- Hide cards when there is no meaningful data.
- Required strings should still be filled with a short fallback rather than omitted.

## Extraction Conventions

- Prefer summarizing multiple pages into one normalized field.
- Keep copied text short and only where it adds value.
- If the site fits more than one type, classify as `mixed`.
- Mark uncertain audience, keyword, and differentiation claims as `inferred`.

## V1 Implementation Advice

- Save the raw crawl separately from the normalized analysis payload.
- Validate AI output against the JSON Schema before storing.
- If validation fails, repair or retry only the invalid section.
- Render the report from the normalized payload only.

## Suggested Next Step

After this schema, the next practical artifact is:

- an extraction pipeline spec that maps crawl data into each field
- or a frontend wireframe that maps each section into cards and states
