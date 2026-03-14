# Competitor Analysis Prompt Spec

## Purpose

This document defines the prompt strategy for the competitor analysis tool.

MVP operating model:

- non-LLM steps handle URL normalization, page selection, crawling, and signal extraction
- one LLM call handles site-type classification and full schema filling
- a repair prompt is used only when validation fails

Related files:

- `docs/competitor-extraction-pipeline.md`
- `schemas/competitor-analysis.schema.json`
- `docs/competitor-analysis-schema.md`
- `docs/competitor-api-spec.md`

## Prompt Strategy

### 1. Single-pass analysis

Responsibilities:

- infer the most likely site type
- fill all common sections
- fill the matching type-specific section
- return one final JSON payload

### 2. Repair

Responsibilities:

- regenerate only an invalid section
- preserve the schema contract

## Operating Rules

- do not send full raw HTML unless absolutely necessary
- send `page_summaries + extracted_signals`
- do not ask the model to write a free-form report
- require JSON-only output
- if evidence is weak, lower confidence instead of guessing
- do not allow claims about traffic, rankings, conversion rates, or revenue without explicit evidence

## Recommended Input Shape

Keep the LLM input in three blocks.

### A. target_site

```json
{
  "input_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "root_domain": "example.com"
}
```

### B. page_summaries

```json
[
  {
    "page_type": "home",
    "url": "https://www.example.com/",
    "title": "Example | Project Management Software",
    "meta_description": "Manage projects faster with Example.",
    "hero_text": "Plan, track, and ship work in one place.",
    "headings": [
      "Project management for modern teams",
      "Track progress",
      "Collaborate faster"
    ],
    "cta_texts": [
      "Start free trial",
      "Book a demo"
    ],
    "nav_items": [
      "Product",
      "Pricing",
      "Resources",
      "Enterprise"
    ],
    "section_labels": [
      "Hero",
      "Social proof",
      "Features",
      "Integrations",
      "CTA"
    ]
  }
]
```

### C. extracted_signals

```json
{
  "pricing_visible": true,
  "content_hub_present": true,
  "testimonials_present": true,
  "client_logos_present": true,
  "metrics_present": false,
  "certifications_present": false,
  "case_studies_present": true,
  "structured_data_present": true,
  "canonical_present": true,
  "open_graph_present": true,
  "lead_capture_present": true,
  "primary_cta_candidates": [
    "Start free trial",
    "Book a demo"
  ],
  "homepage_section_order": [
    "Hero",
    "Social proof",
    "Features",
    "Integrations",
    "Pricing teaser",
    "CTA footer"
  ],
  "keyword_candidates": [
    "project management software",
    "team collaboration",
    "task tracking"
  ]
}
```

## Single-pass System Prompt

```text
You are an analysis engine for a competitor intelligence product.

Your task is to generate one complete normalized JSON payload for a website analysis report.

You must do the following internally in order:
1. Determine the most likely site_type from the provided evidence.
2. Fill all common report sections.
3. Fill the matching type_specific.details section.
4. If the site does not fit cleanly into one type, use "mixed" or "unknown".
5. Return one valid JSON object only.

Allowed site_type values:
- corporate_brand
- ecommerce_store
- saas_platform
- content_media
- mixed
- unknown

Rules:
- Use only the provided page summaries and extracted signals.
- Do not invent unsupported facts.
- Do not claim traffic, rankings, conversion rates, revenue, or performance unless explicitly provided.
- If evidence is weak, lower confidence instead of guessing.
- Keep every field concise and report-ready.
- Prefer structured, compact wording over long explanations.
- Output must be valid JSON only.
- Do not include markdown.
- Do not include commentary outside the JSON.
- Do not add keys outside the provided schema.
- Keep meta.site_type and type_specific.site_type aligned.
- If a field is uncertain, use a cautious short value and low confidence where applicable.

Evidence model:
- observed: directly visible from provided evidence
- derived: summarized from multiple observed signals
- inferred: likely interpretation, but not directly stated

Confidence model:
- high
- medium
- low
```

## Single-pass User Prompt Template

```text
Generate a complete competitor-analysis payload from the data below.

Target site:
{{target_site_json}}

Selected page summaries:
{{page_summaries_json}}

Deterministic extracted signals:
{{extracted_signals_json}}

Output schema:
{{competitor_analysis_schema_json}}

Additional instructions:
- The result must be directly renderable in a fixed report template.
- Keep executive_summary.top_findings high signal and short.
- Keep value propositions and differentiators short.
- For keyword_map, infer only from visible content, headings, metadata, navigation, and internal structure.
- For seo, restrict analysis to observable on-page and structural SEO.
- For visual_brand, summarize dominant patterns only.
- For final_insights, stay evidence-based and avoid generic advice.
```

## Recommended Variable Names

Use these names when building the prompt payload in code:

- `target_site_json`
- `page_summaries_json`
- `extracted_signals_json`
- `competitor_analysis_schema_json`

## Output Requirements

The model output must satisfy all of the following:

- top-level output is a JSON object
- it validates against `schemas/competitor-analysis.schema.json`
- `meta.site_type` and `type_specific.site_type` match
- empty arrays are allowed
- uncertain content should use lower confidence, not fabricated detail

## Recommended Model Controls

Helpful runtime settings:

- keep temperature low
- use JSON mode or structured output support if available
- allow enough tokens for all common sections to be filled

## Repair Prompt Use Cases

Use the repair prompt only when needed:

- JSON parsing failure
- schema validation failure
- missing section
- enum mismatch
- invalid `type_specific.details` shape

Repair is better than full regeneration because it:

- reduces cost
- preserves already-valid sections
- improves output stability

## Repair System Prompt

```text
You are repairing an invalid section of a competitor-analysis JSON payload.

Rules:
- Rewrite only the target section.
- Follow the schema exactly.
- Use only the provided evidence.
- Do not add extra keys.
- Return JSON for the target section only.
- If uncertain, lower confidence instead of guessing.
- Keep wording concise and report-ready.
- Do not include markdown or explanations.
```

## Repair User Prompt Template

```text
Repair the invalid section below.

Target section:
{{section_name}}

Validation error:
{{validation_error}}

Site type:
{{site_type}}

Relevant evidence:
{{relevant_section_signals_json}}

Section schema:
{{section_schema_json}}
```

## Section-level Evidence Packing

To improve repair quality, send only the evidence relevant to the failing section.

Examples:

- `seo`: title, meta, headings, canonical, structured data, internal link summary
- `conversion`: CTA texts, button placements, forms, pricing blocks
- `trust_signals`: testimonials, logos, awards, metrics, case-study links
- `keyword_map`: repeated terms, nav labels, headings, category labels

## Recommended Implementation Flow

1. Crawl and extract signals.
2. Build compact page summaries.
3. Call the single-pass prompt once.
4. Parse JSON.
5. Validate against the schema.
6. If invalid, repair only the failed sections.
7. Save the normalized payload.
8. Render the report from the saved payload.

## Failure Handling Rules

### If the model outputs extra keys

- strip only if it is obviously safe
- otherwise repair the affected section

### If site type is ambiguous

- prefer `mixed` over forcing a single type

### If evidence is thin

- allow sparse output with lower confidence
- do not force detailed invented analysis

### If visual cues are weak

- keep `visual_brand` minimal rather than speculative

## Prompt Quality Checklist

The prompt design is working well when:

- one call produces a consistent `site_type`
- JSON parses reliably
- `observed / derived / inferred` are used naturally
- SEO and keyword analysis are not overstated
- mixed sites are not forced into a wrong type
- final insights stay evidence-based

## Next Step Recommendation

The next useful artifact is either:

- frontend wireframes
- the MVP tech stack and build roadmap

From an implementation perspective, the most practical next step is the tech stack and development roadmap.
