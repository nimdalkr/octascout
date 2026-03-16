# Octa Memory SEO Layer

## Goal

OctaScout should not describe SEO as a simple technical checklist.

It should answer:

- Has this site invested meaningfully in SEO?
- How has this site invested in SEO?
- What search surfaces is this site trying to win?
- Where does search traffic appear to be routed?
- What is missing or weak in the current SEO structure?

This layer is designed to let OctaScout feel "LLM-like" in SEO analysis even when the system is mostly deterministic.

## Core Product View

SEO analysis in OctaScout should be interpreted as:

- search intent coverage
- landing page strategy
- content architecture
- internal linking strategy
- technical SEO maturity
- conversion routing from search entry pages

The output should help SEO marketers and marketing planners quickly understand how much effort a site has put into search visibility.

## Primary Questions

Every SEO report should answer these 4 questions first:

1. How much SEO effort is visible on this site?
2. What kind of SEO strategy is this site using?
3. What kinds of keywords and search intents is the site targeting?
4. What structural strengths and weaknesses are visible?

## SEO Effort Levels

OctaScout should classify SEO effort into one of 4 levels:

### 1. Low

Characteristics:

- only basic homepage title or meta
- weak page depth
- no clear landing expansion
- little or no content hub
- thin internal link architecture

Interpretation:

- the site is not investing much in organic search beyond minimum setup

### 2. Moderate

Characteristics:

- page-specific titles and meta exist on important pages
- some structured landing pages exist
- category or service pages are present
- technical basics are partially managed

Interpretation:

- the site appears to care about search visibility, but the structure is still limited

### 3. High

Characteristics:

- multiple SEO-oriented page types exist
- clear content hub, category hub, or solution landing strategy
- internal links appear deliberate
- keyword surfaces extend beyond brand terms
- technical SEO hygiene is generally strong

Interpretation:

- the site has clearly invested in SEO as a real acquisition channel

### 4. Very High

Characteristics:

- multiple keyword-entry page types are present
- strong topic cluster structure
- landing expansion is systematic
- search intent coverage is broad
- technical SEO, content SEO, and conversion routing are all aligned

Interpretation:

- the site appears to treat SEO as a major growth channel

## SEO Strategy Models

Each benchmark or analyzed site can be mapped to one dominant SEO model plus optional secondary models.

### `branded_corporate`

Typical signals:

- company/about/investor/esg/news pages
- limited non-brand landing depth
- strong branded search orientation

Typical goal:

- protect branded search and trust signals

### `service_landing_expansion`

Typical signals:

- many service, industry, solution, or location pages
- case studies linked from service pages
- strong lead capture routes

Typical goal:

- capture problem-solving or service comparison queries

### `content_hub`

Typical signals:

- blog/resources/guides/insights/newsroom
- editorial cadence
- article-to-product or article-to-service linking

Typical goal:

- acquire informational search traffic

### `product_seo`

Typical signals:

- product, category, collection, comparison, pricing, feature pages
- strong internal links between commercial pages

Typical goal:

- win commercial and transaction-oriented queries

### `marketplace_seo`

Typical signals:

- listing pages, detail pages, local or category variations
- many crawlable searchable inventory pages

Typical goal:

- scale search traffic through inventory depth

### `programmatic_seo`

Typical signals:

- repeated template pages at scale
- parameterized or pattern-based landing generation
- large URL clusters

Typical goal:

- capture broad long-tail search intent

### `news_media_seo`

Typical signals:

- article freshness
- headline volume
- date and author patterns
- category-based publishing structure

Typical goal:

- rank for recency-sensitive or editorial queries

### `community_seo`

Typical signals:

- user-generated pages
- board/topic/post structure
- repeat crawlable discussion pages

Typical goal:

- rank for long-tail and discussion intent

### `app_or_platform_seo`

Typical signals:

- feature pages
- use case pages
- docs/help/templates pages
- signup-oriented conversion from SEO entries

Typical goal:

- acquire users through feature, workflow, and comparison queries

## Required SEO Data Model

OctaScout should store two layers:

### 1. Page-level SEO facts

Per page:

- url
- page_type
- title
- meta_description
- canonical
- robots_meta
- hreflang_present
- indexable
- text_length
- h1_count
- h2_count
- h3_count
- internal_link_count
- external_link_count
- image_count
- missing_alt_count
- structured_data_present
- open_graph_present
- twitter_meta_present
- breadcrumb_present
- updated_date
- content_type
- primary_topic
- depth
- js_rendered

### 2. Site-level SEO interpretation

Per site:

- seo_effort_level
- seo_strategy_model_primary
- seo_strategy_model_secondary
- targeted_intent_types
- keyword_surface_profile
- landing_structure_profile
- content_hub_present
- category_hub_present
- internal_linking_model
- technical_seo_maturity
- conversion_from_seo_profile
- observed_strengths
- observed_gaps

## Intent Coverage Model

OctaScout should map site pages into these search-intent buckets:

- `brand`
- `category`
- `problem_solution`
- `comparison`
- `transaction`
- `local`
- `educational`
- `support`
- `community`

The report should explicitly say which intent buckets are strongly represented and which are missing.

Example:

- strong: brand, category, transaction
- moderate: educational
- weak: comparison, problem_solution

## SEO Effort Scoring Logic

This should be rule-based first.

Example weighting:

- page-specific title coverage: +2
- page-specific meta coverage: +2
- content hub present: +4
- category or solution landing clusters: +4
- internal hub pages identified: +3
- breadcrumb presence: +2
- canonical coverage: +2
- structured data presence: +2
- sitemap present: +2
- robots.txt present: +1
- topic clusters with 3+ pages: +4
- article-to-commercial internal routing: +4
- obvious SEO template expansion: +5

Negative signals:

- only homepage indexed-looking structure: -4
- repeated duplicate titles: -3
- no category or landing expansion: -3
- support or legal pages dominate crawl: -5
- shallow crawl depth with weak internal graph: -4

Suggested output mapping:

- 0-4 -> Low
- 5-11 -> Moderate
- 12-19 -> High
- 20+ -> Very High

## "How They Did SEO" Explanation Model

This is the key report section.

OctaScout should generate short structured interpretations such as:

- "This site appears to rely mainly on branded search and trust-oriented company pages."
- "This site expands search reach through service landing pages and case-study support pages."
- "This site uses a content hub plus feature landing strategy to capture both informational and conversion intent."
- "This site appears to scale SEO via listing/detail page architecture rather than editorial content."

These explanations should come from deterministic rule templates, not freeform generation.

## SEO Pattern Library

Octa Memory should also store reusable SEO patterns.

Each pattern should include:

- `pattern_id`
- `name`
- `applies_to_site_types`
- `trigger_signals`
- `interpretation`
- `expected_strengths`
- `expected_gaps`

Examples:

### `service_pages_plus_cases`

- applies_to: `agency_service`, `corporate_brand`
- trigger_signals: service pages, case studies, contact CTAs
- interpretation: lead-gen SEO through commercial service pages

### `blog_to_signup_routing`

- applies_to: `saas_platform`, `platform_service`
- trigger_signals: blog/resources plus signup links
- interpretation: informational acquisition routed into product signup

### `inventory_driven_marketplace`

- applies_to: `marketplace`, `platform_service`
- trigger_signals: listing/detail pattern, search filters, large URL clusters
- interpretation: search growth through inventory expansion

### `news_freshness_model`

- applies_to: `content_media`
- trigger_signals: dated articles, category archives, headline volume
- interpretation: SEO relies on freshness and editorial scale

## Report Output Structure

The SEO section should be shown in this order:

1. `SEO effort level`
2. `How this site appears to do SEO`
3. `Primary SEO model`
4. `Targeted search intents`
5. `Keyword surface and landing structure`
6. `Technical SEO foundation`
7. `Search-to-conversion routing`
8. `Strengths`
9. `Weak spots`

## Example Output Shape

```json
{
  "seo_effort_level": "high",
  "seo_strategy_model_primary": "service_landing_expansion",
  "seo_strategy_model_secondary": ["content_hub"],
  "targeted_intent_types": ["brand", "category", "problem_solution"],
  "keyword_surface_profile": {
    "brand": "strong",
    "category": "strong",
    "problem_solution": "moderate",
    "comparison": "weak",
    "transaction": "moderate"
  },
  "landing_structure_profile": {
    "service_pages": true,
    "category_pages": false,
    "blog_hub": true,
    "programmatic_clusters": false
  },
  "internal_linking_model": "blog_to_service_hub",
  "technical_seo_maturity": "moderate",
  "conversion_from_seo_profile": "blog_to_contact",
  "how_they_do_seo": [
    "This site expands search reach through service landing pages.",
    "Content pages appear to support trust and problem-solution discovery.",
    "Organic traffic appears to be routed toward inquiry conversion."
  ],
  "strengths": [
    "Clear service landing structure",
    "Good article-to-service internal linking"
  ],
  "gaps": [
    "Weak comparison-page coverage",
    "Limited structured data usage"
  ]
}
```

## Immediate Implementation Priority

For MVP, the most important 5 additions are:

1. `seo_effort_level`
2. `seo_strategy_model_primary`
3. `targeted_intent_types`
4. `conversion_from_seo_profile`
5. `how_they_do_seo`

These 5 fields create the strongest user-perceived value.

## Next Build Step

After this design is approved:

1. add SEO strategy fields to Octa Memory benchmark format
2. add deterministic scoring in `extract.ts` and `heuristic.ts`
3. expose the new SEO interpretation block in the report UI
4. add benchmark examples for SaaS, ecommerce, marketplace, community, and media SEO models
