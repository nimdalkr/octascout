# Competitor Analysis Report Template

## Goal

This document defines the fixed report template for a homepage-based competitor analysis tool.

The product renders a structured report from a normalized analysis payload.
AI does not design the report. AI only fills the schema.

## Template Principles

- Keep the base report identical across all site types.
- Separate `observed facts` from `AI inferences`.
- Prefer short cards and comparison-ready sections over long narrative blocks.
- Show confidence or evidence when a conclusion may be uncertain.
- Add only a small number of type-specific sections after the common core.

## Supported Site Types

- Corporate / Brand Website
- Ecommerce / Store
- SaaS / Platform
- Content / Media

## Report Page Structure

1. Report Header
2. Executive Summary
3. Site Identity
4. Core Offer
5. Messaging Analysis
6. Audience Analysis
7. Conversion Analysis
8. Information Architecture
9. Trust Signals
10. SEO Structure
11. Visual / Brand Direction
12. Keyword Map
13. Type-Specific Section
14. Final Insights

## 1. Report Header

Purpose: identify the analyzed target and report metadata.

Fields:

- Analyzed URL
- Site name
- Detected site type
- Analysis date
- Crawled page count
- Overall confidence label

UI blocks:

- Page title: `Competitor Site Analysis`
- Subtitle: `{site_name} | {site_type}`
- Meta chips: URL, analysis timestamp, pages analyzed

## 2. Executive Summary

Purpose: give a fast high-level read before detail sections.

Fields:

- One-line site summary
- Primary business model
- Primary conversion goal
- Top 3 notable findings

Card layout:

- Left: one-line summary
- Right: 3 key findings

## 3. Site Identity

Purpose: define what kind of site this is and what it appears to do.

Fields:

- Site category
- Business model
- Main purpose of the website
- Geographic or language focus
- Brand positioning summary

Recommended card labels:

- `What This Site Is`
- `Business Model`
- `Positioning`

## 4. Core Offer

Purpose: capture the main products, services, or functional offers.

Fields:

- Primary product or service
- Secondary offers
- Main categories or solution areas
- Price visibility
- Offer clarity score

Recommended cards:

- `Primary Offer`
- `Supporting Offers`
- `Offer Clarity`

## 5. Messaging Analysis

Purpose: extract how the site communicates value.

Fields:

- Main headline
- Main subheadline
- Repeated value propositions
- Differentiation claims
- Brand tone summary

Recommended cards:

- `Headline Breakdown`
- `Value Proposition`
- `Differentiation`
- `Tone of Voice`

Note:

- The exact text should be trimmed.
- Long copy should be summarized, not pasted.

## 6. Audience Analysis

Purpose: estimate who the site is targeting and which pain points it addresses.

Fields:

- Primary audience segments
- Secondary audience segments
- Stated or implied pain points
- Job-to-be-done summary
- Audience confidence notes

Recommended cards:

- `Primary Audience`
- `Pain Points`
- `Problem Framing`

## 7. Conversion Analysis

Purpose: show how the site tries to convert users.

Fields:

- Primary CTA
- Secondary CTA
- CTA placement summary
- Lead form presence
- Signup / trial / purchase path
- Conversion friction notes

Recommended cards:

- `Primary CTA`
- `CTA Placement`
- `Conversion Flow`
- `Potential Friction`

## 8. Information Architecture

Purpose: explain how the homepage and key pages are structured.

Fields:

- Main navigation items
- Footer structure summary
- Key page types detected
- Homepage section order
- Internal linking style

Recommended cards:

- `Navigation`
- `Homepage Section Flow`
- `Key Page Types`

## 9. Trust Signals

Purpose: identify credibility-building mechanisms.

Fields:

- Testimonials present
- Client or brand logos present
- Metrics or quantified proof
- Certifications or guarantees
- Case studies or success stories
- Social proof summary

Recommended cards:

- `Social Proof`
- `Authority Signals`
- `Quantified Trust`

## 10. SEO Structure

Purpose: analyze on-page and structural SEO signals that can be observed directly.

Fields:

- Title tag pattern
- Meta description usage
- H1 presence and quality
- H2 and content hierarchy
- URL structure
- Indexable content sections
- Internal linking depth
- Blog / resources presence
- Image alt usage
- Structured data presence
- Canonical usage
- Open Graph / social meta coverage

Recommended cards:

- `Metadata Structure`
- `Heading Structure`
- `Content Hub Presence`
- `Technical SEO Signals`
- `SEO Opportunities`

Important:

- Do not present traffic, ranking, or performance as facts unless sourced externally.
- Frame this section as `observable SEO structure`.

## 11. Visual / Brand Direction

Purpose: summarize how the site looks and what style it signals.

Fields:

- Design tone
- Use of product UI screenshots
- Use of lifestyle or editorial imagery
- Color / contrast summary
- Motion or interaction notes
- Layout density

Recommended cards:

- `Visual Style`
- `Imagery Pattern`
- `Design Intent`

## 12. Keyword Map

Purpose: summarize the site's likely keyword focus from visible content.

Fields:

- Brand keywords
- Repeated non-brand keywords
- Category keywords
- Problem-oriented keywords
- Feature-oriented keywords
- Keyword intent summary

Recommended cards:

- `Core Keywords`
- `Keyword Themes`
- `Search Intent Estimate`

Note:

- Mark this as inferred from page copy, headings, metadata, and internal links.

## 13. Type-Specific Section

This section appears after the common core and changes by detected site type.

### A. Corporate / Brand Website

Fields:

- Company introduction style
- Service lines or business units
- Inquiry / consultation flow
- Recruitment or company culture emphasis

Cards:

- `Company Framing`
- `Service Portfolio`
- `Lead Generation Path`

### B. Ecommerce / Store

Fields:

- Main product categories
- Featured products or collections
- Discount / promotion patterns
- Price anchoring strategy
- Purchase support signals
- Cart / checkout prompts

Cards:

- `Category Strategy`
- `Merchandising Signals`
- `Pricing & Promotion`
- `Purchase Flow`

### C. SaaS / Platform

Fields:

- Main features
- Use cases
- Free trial / demo strategy
- Pricing model
- Integration or ecosystem references
- ROI or efficiency claims

Cards:

- `Product Feature Focus`
- `Use Case Framing`
- `Trial / Demo Conversion`
- `Pricing Model`

### D. Content / Media

Fields:

- Main content topics
- Publishing structure
- Subscription prompts
- Editorial tone
- Monetization hints

Cards:

- `Content Themes`
- `Publishing Model`
- `Audience Capture Strategy`

## 14. Final Insights

Purpose: close the report with compact strategic takeaways.

Fields:

- What the site does well
- What feels weak or missing
- Most visible differentiation signal
- Suggested follow-up questions

Recommended cards:

- `Strengths`
- `Weak Spots`
- `Open Questions`

## Evidence Model

Each insight should support one of the following states:

- `Observed`: directly visible on crawled pages
- `Derived`: summarized from multiple observed elements
- `Inferred`: likely interpretation with uncertainty

Recommended UI treatment:

- Badge per item: `Observed`, `Derived`, `Inferred`
- Confidence level: `High`, `Medium`, `Low`

## Recommended Output Rules

- Each section should fit within 1 to 4 cards.
- Each card should contain 1 short paragraph or 3 to 5 bullets.
- Avoid free-form essays.
- Keep the same card order for all reports.
- Hide empty cards rather than rendering placeholders.

## Frontend Rendering Notes

- The layout should feel like a dashboard report, not a chat transcript.
- Use sticky section navigation on desktop.
- Use stacked cards on mobile.
- The report should be export-friendly for PDF or shareable links later.
- The header, summary, and final insights should remain visible even when some middle cards are missing.

## Minimum Payload Required To Render The Template

```json
{
  "meta": {
    "site_name": "",
    "url": "",
    "site_type": "",
    "analysis_date": "",
    "pages_crawled": 0,
    "confidence": ""
  },
  "executive_summary": {
    "summary": "",
    "business_model": "",
    "primary_conversion_goal": "",
    "top_findings": []
  },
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

## MVP Scope Recommendation

For V1, build the report with:

- Report Header
- Executive Summary
- Site Identity
- Core Offer
- Messaging Analysis
- Conversion Analysis
- Trust Signals
- SEO Structure
- Keyword Map
- One Type-Specific Section
- Final Insights

Defer for later:

- Numeric scoring
- Multi-site side-by-side comparison
- Editable annotations
- Traffic or ranking estimation without external sources
