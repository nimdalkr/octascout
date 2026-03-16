import type { SiteType } from "../../lib/types/report";

import archetypes from "../../storage/octa-memory/archetypes.json";
import benchmarks from "../../storage/octa-memory/benchmarks.json";
import domainOverrides from "../../storage/octa-memory/domain-overrides.json";
import falsePositivePatterns from "../../storage/octa-memory/false-positive-patterns.json";

type ArchetypeSeed = {
  slug: SiteType;
  name: string;
  description: string;
  business_model_summary: string;
  default_funnel: string[];
  core_signals: string[];
};

type BenchmarkSeed = {
  domain: string;
  site_type: SiteType;
  descriptor: string;
  expected_primary_cta: string;
  expected_funnel: string[];
  known_noise_patterns?: string[];
};

type DomainOverrideSeed = {
  domain_pattern: string;
  forced_site_type: SiteType;
  ignore_paths?: string[];
  ignore_subdomains?: string[];
  priority_paths?: string[];
  notes?: string;
};

type FalsePositiveSeed = {
  pattern: string;
  pattern_type: "keyword" | "path_prefix";
  applies_to: string;
  reason: string;
  severity: "high" | "medium" | "low";
};

const archetypeSeeds = archetypes as ArchetypeSeed[];
const benchmarkSeeds = benchmarks as BenchmarkSeed[];
const overrideSeeds = domainOverrides as DomainOverrideSeed[];
const falsePositiveSeeds = falsePositivePatterns as FalsePositiveSeed[];

function normalizeHost(host: string) {
  return host.toLowerCase().replace(/^www\./, "");
}

function safeUrl(url: string) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

export function getOctaMemoryArchetype(siteType: SiteType) {
  return archetypeSeeds.find((item) => item.slug === siteType) ?? null;
}

export function getOctaMemoryBenchmark(url: string) {
  const parsed = safeUrl(url);
  if (!parsed) return null;
  const host = normalizeHost(parsed.hostname);
  return benchmarkSeeds.find((item) => host === normalizeHost(item.domain) || host.endsWith(`.${normalizeHost(item.domain)}`)) ?? null;
}

export function getOctaMemoryDomainOverride(url: string) {
  const parsed = safeUrl(url);
  if (!parsed) return null;
  const host = normalizeHost(parsed.hostname);
  return overrideSeeds.find((item) => host === normalizeHost(item.domain_pattern) || host.endsWith(`.${normalizeHost(item.domain_pattern)}`)) ?? null;
}

export function getOctaMemoryKnownNoise(url: string) {
  const benchmark = getOctaMemoryBenchmark(url);
  return benchmark?.known_noise_patterns ?? [];
}

export function getOctaMemoryFalsePositiveKeywords() {
  return falsePositiveSeeds
    .filter((item) => item.pattern_type === "keyword")
    .map((item) => item.pattern.toLowerCase());
}

export function isOctaMemoryIgnoredUrl(url: string) {
  const parsed = safeUrl(url);
  if (!parsed) return false;

  const host = normalizeHost(parsed.hostname);
  const pathname = parsed.pathname.toLowerCase();
  const override = getOctaMemoryDomainOverride(url);

  if (override?.ignore_subdomains?.some((subdomain) => host === normalizeHost(subdomain))) {
    return true;
  }

  if (override?.ignore_paths?.some((path) => pathname.startsWith(path.toLowerCase()))) {
    return true;
  }

  return falsePositiveSeeds.some((item) => item.pattern_type === "path_prefix" && pathname.startsWith(item.pattern.toLowerCase()));
}

export function getOctaMemoryPriorityUrls(targetUrl: string) {
  const parsed = safeUrl(targetUrl);
  if (!parsed) return [];
  const override = getOctaMemoryDomainOverride(targetUrl);
  if (!override?.priority_paths?.length) return [];

  return override.priority_paths.map((path) => new URL(path, parsed).toString());
}
