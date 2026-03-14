import OpenAI from "openai";

import type { CompetitorAnalysisPayload } from "../../lib/types/report";
import { buildSinglePassUserPrompt, buildRepairUserPrompt, REPAIR_SYSTEM_PROMPT, SINGLE_PASS_SYSTEM_PROMPT } from "./prompts";
import { buildHeuristicPayload } from "./heuristic";
import { mapSchemaPayloadToAppPayload } from "./payload";
import { topLevelSectionsFromErrors, validateRawAnalysisPayload } from "./validation";
import type { AnalysisInput, RepairSectionInput } from "./types";

function parseJsonObject(text: string) {
  const trimmed = text.trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Model output did not contain a JSON object.");
  }

  return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
}

async function callModel(systemPrompt: string, userPrompt: string) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5",
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: systemPrompt }]
      },
      {
        role: "user",
        content: [{ type: "input_text", text: userPrompt }]
      }
    ]
  });

  const outputText = (response as { output_text?: string }).output_text;

  if (!outputText) {
    throw new Error("Model response did not contain output_text.");
  }

  return parseJsonObject(outputText);
}

function sectionEvidence(input: AnalysisInput, sectionName: string) {
  switch (sectionName) {
    case "seo":
      return {
        page_summaries: input.pageSummaries.map((page) => ({
          page_type: page.page_type,
          url: page.url,
          title: page.title,
          meta_description: page.meta_description,
          headings: page.headings
        })),
        extracted_signals: {
          title_patterns: input.extractedSignals.title_patterns,
          url_paths: input.extractedSignals.url_paths,
          structured_data_present: input.extractedSignals.structured_data_present,
          canonical_present: input.extractedSignals.canonical_present,
          open_graph_present: input.extractedSignals.open_graph_present,
          content_hub_present: input.extractedSignals.content_hub_present
        }
      };
    case "conversion":
      return {
        page_summaries: input.pageSummaries.map((page) => ({
          page_type: page.page_type,
          url: page.url,
          cta_texts: page.cta_texts,
          hero_text: page.hero_text
        })),
        extracted_signals: {
          primary_cta_candidates: input.extractedSignals.primary_cta_candidates,
          pricing_visible: input.extractedSignals.pricing_visible,
          lead_capture_present: input.extractedSignals.lead_capture_present
        }
      };
    default:
      return {
        page_summaries: input.pageSummaries,
        extracted_signals: input.extractedSignals
      };
  }
}

async function repairRawPayload(rawPayload: Record<string, unknown>, input: AnalysisInput, siteType: string) {
  const firstValidation = validateRawAnalysisPayload(rawPayload);

  if (firstValidation.valid) {
    return rawPayload;
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("Invalid payload and no OpenAI key available for repair.");
  }

  const sections = topLevelSectionsFromErrors(firstValidation.errors).slice(0, 4);
  const repaired = { ...rawPayload };

  for (const sectionName of sections) {
    const repairInput: RepairSectionInput = {
      sectionName,
      validationError: firstValidation.errors
        .filter(
          (error) =>
            (error.instancePath || "").includes(`/${sectionName}`) ||
            error.instancePath === "" ||
            error.params?.missingProperty === sectionName
        )
        .map((error) => `${error.instancePath || "/"} ${error.message || ""}`.trim())
        .join("; "),
      siteType,
      relevantEvidence: sectionEvidence(input, sectionName),
      currentSectionValue: repaired[sectionName]
    };

    const sectionValue = await callModel(REPAIR_SYSTEM_PROMPT, buildRepairUserPrompt(repairInput));
    repaired[sectionName] = sectionValue;
  }

  return repaired;
}

export async function generateAnalysisPayload(input: AnalysisInput): Promise<CompetitorAnalysisPayload> {
  if (!process.env.OPENAI_API_KEY) {
    return buildHeuristicPayload(input);
  }

  const rawPayload = await callModel(
    SINGLE_PASS_SYSTEM_PROMPT,
    buildSinglePassUserPrompt(input)
  );

  const repaired = await repairRawPayload(
    rawPayload,
    input,
    String(rawPayload?.type_specific?.site_type || rawPayload?.meta?.site_type || "unknown")
  );

  const validation = validateRawAnalysisPayload(repaired);

  if (!validation.valid) {
    throw new Error(
      `Analysis payload validation failed: ${validation.errors
        .map((error) => `${error.instancePath || "/"} ${error.message || ""}`.trim())
        .join("; ")}`
    );
  }

  return mapSchemaPayloadToAppPayload(repaired);
}
