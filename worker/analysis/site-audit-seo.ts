import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

type SiteAuditItem = {
  url: string;
  depth?: number;
  status?: number;
  title?: string;
  description?: string;
  canonical?: string;
  h1?: string;
  h1_count?: number;
  h2_count?: number;
  h3_count?: number;
  links_inner?: number;
  links_outer?: number;
  images?: number;
  images_without_alt?: number;
  images_alt_empty?: number;
  schema_types?: string;
  html_size?: number;
  html_size_rendered?: number;
  dom_size?: number;
  text_ratio_percent?: number;
  page_date?: string;
  lighthouse_scores_performance?: number;
  lighthouse_scores_seo?: number;
};

type SiteAuditJson = {
  items?: SiteAuditItem[];
  scan?: {
    url?: string;
    version?: string;
    time?: number;
  };
};

export type SiteAuditSeoResult = {
  pages: SiteAuditItem[];
  version: string | null;
  sourceUrl: string;
  elapsedSeconds: number | null;
};

function isEnabled() {
  return process.env.SITE_AUDIT_SEO_ENABLED !== "false";
}

function resolveScriptPath() {
  return path.join(process.cwd(), "node_modules", "site-audit-seo", "src", "index.js");
}

function outputPaths(targetUrl: string) {
  const hostname = new URL(targetUrl).hostname.replace(/^www\./i, "");
  const safeName = hostname.replace(/[^a-z0-9.-]+/gi, "-").toLowerCase();
  const outDir = path.join(process.cwd(), ".tmp-site-audit");
  const outName = `${safeName}-${Date.now()}`;
  const jsonPath = path.join(outDir, `${outName}.json`);
  return { outDir, outName, jsonPath };
}

function waitForProcess(command: string, args: string[], timeoutMs: number) {
  return new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      stdio: ["ignore", "ignore", "pipe"],
      windowsHide: true
    });

    let stderr = "";
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("site-audit-seo timed out."));
    }, timeoutMs);

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });

    child.on("close", (code) => {
      clearTimeout(timeout);
      resolve({ code, stderr });
    });
  });
}

export async function runSiteAuditSeo(targetUrl: string): Promise<SiteAuditSeoResult | null> {
  if (!isEnabled()) return null;

  const scriptPath = resolveScriptPath();
  const { outDir, outName, jsonPath } = outputPaths(targetUrl);

  try {
    await fs.mkdir(outDir, { recursive: true });
  } catch {
    return null;
  }

  const maxRequests = process.env.SITE_AUDIT_SEO_MAX_REQUESTS || "12";
  const maxDepth = process.env.SITE_AUDIT_SEO_MAX_DEPTH || "2";
  const timeoutMs = Number(process.env.SITE_AUDIT_SEO_TIMEOUT_MS || 180000);
  const useLighthouse = process.env.SITE_AUDIT_SEO_LIGHTHOUSE === "true";
  const args = [
    scriptPath,
    "-u",
    targetUrl,
    "-m",
    maxRequests,
    "-d",
    maxDepth,
    "--preset",
    "seo",
    "--json",
    "--no-remove-json",
    "--out-dir",
    outDir,
    "--out-name",
    outName
  ];

  if (useLighthouse) args.push("--lighthouse");

  try {
    const result = await waitForProcess(process.execPath, args, timeoutMs);
    const raw = await fs.readFile(jsonPath, "utf8");
    const parsed = JSON.parse(raw) as SiteAuditJson;

    return {
      pages: parsed.items || [],
      version: parsed.scan?.version || null,
      sourceUrl: parsed.scan?.url || targetUrl,
      elapsedSeconds: parsed.scan?.time ?? null
    };
  } catch {
    try {
      const raw = await fs.readFile(jsonPath, "utf8");
      const parsed = JSON.parse(raw) as SiteAuditJson;

      return {
        pages: parsed.items || [],
        version: parsed.scan?.version || null,
        sourceUrl: parsed.scan?.url || targetUrl,
        elapsedSeconds: parsed.scan?.time ?? null
      };
    } catch {
      return null;
    }
  }
}
