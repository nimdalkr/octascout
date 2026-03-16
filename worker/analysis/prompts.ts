import analysisSchema from "../../schemas/competitor-analysis.schema.json";
import type { AnalysisInput, RepairSectionInput } from "./types";

export const SINGLE_PASS_SYSTEM_PROMPT = `You are an analysis engine for a competitor intelligence product.

Your task is to generate one complete normalized JSON payload for a website analysis report.

You must do the following internally in order:
1. Determine the most likely site_type from the provided evidence.
2. Fill all common report sections.
3. Fill the matching type_specific.details section.
4. If the site does not fit cleanly into one type, use "mixed" or "unknown".
5. Return one valid JSON object only.

Allowed site_type values:
- exchange_platform
- marketplace
- tool_utility
- landing_leadgen
- community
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
- low`;

export const REPAIR_SYSTEM_PROMPT = `You are repairing an invalid section of a competitor-analysis JSON payload.

Rules:
- Rewrite only the target section.
- Follow the schema exactly.
- Use only the provided evidence.
- Do not add extra keys.
- Return JSON for the target section only.
- If uncertain, lower confidence instead of guessing.
- Keep wording concise and report-ready.
- Do not include markdown or explanations.`;

export function buildSinglePassUserPrompt(input: AnalysisInput) {
  return `Generate a complete competitor-analysis payload from the data below.

Target site:
${JSON.stringify(input.targetSite, null, 2)}

Selected page summaries:
${JSON.stringify(input.pageSummaries, null, 2)}

Deterministic extracted signals:
${JSON.stringify(input.extractedSignals, null, 2)}

Output schema:
${JSON.stringify(analysisSchema, null, 2)}

Additional instructions:
- The result must be directly renderable in a fixed report template.
- Keep executive_summary.top_findings high signal and short.
- Keep value propositions and differentiators short.
- For keyword_map, infer only from visible content, headings, metadata, navigation, and internal structure.
- For seo, restrict analysis to observable on-page and structural SEO.
- For visual_brand, summarize dominant patterns only.
- For final_insights, stay evidence-based and avoid generic advice.`;
}

export function buildRepairUserPrompt(input: RepairSectionInput) {
  const sectionSchema =
    typeof analysisSchema === "object" && analysisSchema && "properties" in analysisSchema
      ? (analysisSchema as { properties?: Record<string, unknown> }).properties?.[input.sectionName]
      : undefined;

  return `Repair the invalid section below.

Target section:
${input.sectionName}

Validation error:
${input.validationError}

Site type:
${input.siteType}

Current section value:
${JSON.stringify(input.currentSectionValue ?? null, null, 2)}

Relevant evidence:
${JSON.stringify(input.relevantEvidence, null, 2)}

Section schema:
${JSON.stringify(sectionSchema ?? {}, null, 2)}`;
}
