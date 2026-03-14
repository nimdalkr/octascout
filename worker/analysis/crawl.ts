import { load } from "cheerio";
import { Agent } from "undici";

import type { CrawlPageType, LinkCandidate, PageSnapshot } from "./types";

type CrawlProgressCallback = (progress: {
  phase: "homepage" | "core" | "deep";
  completed: number;
  total: number;
  url: string;
}) => Promise<void> | void;

const preferredPageTypes: { pageType: CrawlPageType; patterns: RegExp[] }[] = [
  { pageType: "about", patterns: [/\/about(\/|$)/i, /\/company(\/|$)/i, /소개|회사|단체|기관|about/i] },
  { pageType: "pricing", patterns: [/\/pricing(\/|$)/i, /\/plans(\/|$)/i, /요금|가격|플랜|후원금|비용/i] },
  { pageType: "feature", patterns: [/\/feature(s)?(\/|$)/i, /\/solution(s)?(\/|$)/i, /서비스|사업|프로그램|활동|solution/i] },
  { pageType: "product", patterns: [/\/product(s)?(\/|$)/i, /상품|제품|program|service/i] },
  { pageType: "category", patterns: [/\/shop(\/|$)/i, /\/store(\/|$)/i, /\/collection(s)?(\/|$)/i, /\/categor(y|ies)(\/|$)/i, /카테고리|분류/i] },
  { pageType: "blog", patterns: [/\/blog(\/|$)/i, /공지|새소식|뉴스|블로그/i] },
  { pageType: "resource", patterns: [/\/resource(s)?(\/|$)/i, /\/guides(\/|$)/i, /\/docs(\/|$)/i, /자료|가이드|리포트|백서/i] },
  { pageType: "contact", patterns: [/\/contact(\/|$)/i, /\/demo(\/|$)/i, /문의|상담|신청|참여|후원|지원/i] }
];

const ctaPattern = /\b(start|book|buy|shop|contact|get|try|request|subscribe|talk|schedule|download|learn)\b/i;
const utilityPathPattern =
  /\/(cart|checkout|login|logout|account|my-page|mypage|privacy|policy|terms|term|search|personalpay|wishlist|orderinquiry|order-history|register|password_lost|qalist)(\/|\.|$)/i;
const utilityTextPattern =
  /\b(login|log in|sign in|logout|privacy|policy|terms|cart|checkout|wishlist|order inquiry|my account)\b|1:1 문의|id\/pw찾기/i;

const insecureDispatcher = new Agent({
  connect: {
    rejectUnauthorized: false
  }
});

function isTlsCertificateError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  const code =
    typeof (error as Error & { code?: string }).code === "string"
      ? (error as Error & { code?: string }).code
      : typeof (error as Error & { cause?: { code?: string } }).cause?.code === "string"
        ? (error as Error & { cause?: { code?: string } }).cause?.code
        : null;

  return [
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    "SELF_SIGNED_CERT_IN_CHAIN",
    "DEPTH_ZERO_SELF_SIGNED_CERT",
    "ERR_TLS_CERT_ALTNAME_INVALID"
  ].includes(code || "");
}

async function fetchWithTimeout(url: string, timeoutMs: number, allowInsecureRetry = true) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; OctaScoutBot/0.1; +https://example.com/bot)",
        accept: "text/html,application/xhtml+xml"
      },
      redirect: "follow",
      signal: controller.signal
    });
  } catch (error) {
    if (allowInsecureRetry && isTlsCertificateError(error)) {
      return fetch(url, {
        headers: {
          "user-agent":
            "Mozilla/5.0 (compatible; OctaScoutBot/0.1; +https://example.com/bot)",
          accept: "text/html,application/xhtml+xml"
        },
        redirect: "follow",
        signal: controller.signal,
        dispatcher: insecureDispatcher
      } as RequestInit & { dispatcher: Agent });
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchRenderedHtml(url: string) {
  const playwright = await import("playwright");
  const browser = await playwright.chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({
      ignoreHTTPSErrors: true,
      userAgent: "Mozilla/5.0 (compatible; OctaScoutBot/0.1; +https://example.com/bot)"
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
    const html = await page.content();
    const finalUrl = page.url();

    return {
      html,
      finalUrl
    };
  } finally {
    await browser.close();
  }
}

function absoluteUrl(baseUrl: string, href: string) {
  try {
    const url = new URL(href, baseUrl);
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function trimText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function pickVisibleText($: ReturnType<typeof load>) {
  $("script,style,noscript,svg").remove();

  const text = trimText($("body").text());
  return text.slice(0, 20000);
}

function pickHeroText($: ReturnType<typeof load>) {
  const candidates = ["main h1", "header h1", "h1", "[data-testid*=hero]", "main p"];

  for (const selector of candidates) {
    const text = trimText($(selector).first().text());

    if (text.length >= 20) {
      return text.slice(0, 320);
    }
  }

  return "";
}

function isUsefulContentBlock(text: string) {
  if (text.length < 18 || text.length > 240) {
    return false;
  }

  if (
    utilityTextPattern.test(text) ||
    /이용약관|개인정보처리방침|이메일 무단수집거부|책임의 한계와 법적고지|copyright|all rights reserved/i.test(
      text
    )
  ) {
    return false;
  }

  return /[A-Za-z가-힣]/.test(text);
}

function pickContentHighlights($: ReturnType<typeof load>) {
  const selectors = [
    "main p",
    "article p",
    "section p",
    "main li",
    "article li",
    "section li",
    "[class*=card] p",
    "[class*=item] p",
    "[class*=program] p",
    "[class*=service] p",
    "[class*=content] p"
  ];
  const blocks: string[] = [];

  for (const selector of selectors) {
    $(selector).each((_, element) => {
      const text = trimText($(element).text());

      if (isUsefulContentBlock(text)) {
        blocks.push(text);
      }
    });
  }

  if (!blocks.length) {
    $("main, article, section")
      .find("div, p, li")
      .each((_, element) => {
        const text = trimText($(element).text());

        if (isUsefulContentBlock(text)) {
          blocks.push(text);
        }
      });
  }

  return Array.from(new Set(blocks)).slice(0, 18);
}

function pickNavItems($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("nav a")
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 1)
        .slice(0, 12)
    )
  );
}

function pickSectionLabels($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("main h2, main h3, section h2, section h3")
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 2)
        .slice(0, 12)
    )
  );
}

function pickCtaTexts($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("a, button, input[type=submit]")
        .map((_, element) => {
          if (element.tagName === "input") {
            return trimText($(element).attr("value") || "");
          }

          return trimText($(element).text());
        })
        .get()
        .filter((text) => text.length > 1 && ctaPattern.test(text))
        .slice(0, 12)
    )
  );
}

function pickHeadings($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("h1, h2, h3")
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 1)
        .slice(0, 16)
    )
  );
}

function pickImageAlts($: ReturnType<typeof load>) {
  return $("img")
    .map((_, element) => trimText($(element).attr("alt") || ""))
    .get()
    .filter(Boolean)
    .slice(0, 24);
}

function pickLinks($: ReturnType<typeof load>, baseUrl: string): LinkCandidate[] {
  const results: LinkCandidate[] = [];

  $("a[href]").each((_, element) => {
    const href = absoluteUrl(baseUrl, $(element).attr("href") || "");
    const text = trimText($(element).text());

    if (!href) {
      return;
    }

    results.push({
      href,
      text
    });
  });

  return results;
}

export async function fetchPageSnapshot(
  url: string,
  pageType: CrawlPageType,
  useBrowserFallback = true
): Promise<PageSnapshot> {
  let response = await fetchWithTimeout(url, 15000);
  let finalUrl = response.url || url;
  let html = await response.text();

  if (useBrowserFallback && (!html || html.length < 500 || response.status >= 400)) {
    try {
      const rendered = await fetchRenderedHtml(url);
      html = rendered.html;
      finalUrl = rendered.finalUrl;
      response = new Response(rendered.html, { status: 200 });
    } catch {
      // Keep the original response body if browser rendering fails.
    }
  }

  const $ = load(html);
  const title = trimText($("title").first().text());
  const metaDescription = trimText($('meta[name="description"]').attr("content") || "");
  const canonical = trimText($('link[rel="canonical"]').attr("href") || "");

  return {
    url: finalUrl,
    pageType,
    statusCode: response.status,
    title,
    metaDescription,
    canonical,
    html,
    visibleText: pickVisibleText($),
    headings: pickHeadings($),
    navItems: pickNavItems($),
    ctaTexts: pickCtaTexts($),
    links: pickLinks($, finalUrl),
    imageAlts: pickImageAlts($),
    heroText: pickHeroText($),
    sectionLabels: pickSectionLabels($),
    contentHighlights: pickContentHighlights($),
    hasStructuredData: html.includes("application/ld+json"),
    hasOpenGraph: html.includes('property="og:') || html.includes("property='og:"),
    hasCanonical: Boolean(canonical)
  };
}

function inferPageType(url: string, text: string): CrawlPageType {
  for (const candidate of preferredPageTypes) {
    if (candidate.patterns.some((pattern) => pattern.test(url) || pattern.test(text))) {
      return candidate.pageType;
    }
  }

  return "other";
}

function shouldSkipCandidate(nextUrl: string, linkText: string) {
  try {
    const url = new URL(nextUrl);
    const combined = `${url.pathname} ${linkText}`;
    return utilityPathPattern.test(combined) || utilityTextPattern.test(linkText);
  } catch {
    return utilityPathPattern.test(nextUrl) || utilityTextPattern.test(linkText);
  }
}

function isContentQuery(next: URL) {
  const keys = Array.from(next.searchParams.keys());
  const hasContentKey = keys.some((key) => ["bo_table", "hid", "wr_id", "sca", "page"].includes(key));
  const isContentPath = /\/bbs\/(board|page)\.php$/i.test(next.pathname);

  return isContentPath && hasContentKey;
}

function candidatePriority(nextUrl: string, linkText: string) {
  const combined = `${nextUrl} ${linkText}`;
  let score = 0;

  if (/소개|회사|단체|기관|about|company/i.test(combined)) score += 6;
  if (/서비스|사업|프로그램|활동|solution|service|program/i.test(combined)) score += 8;
  if (/공지|새소식|뉴스|블로그|blog|news/i.test(combined)) score += 4;
  if (/후원|기부|신청|참여|문의|상담|지원|contact|apply/i.test(combined)) score += 7;
  if (/제품|상품|product|collection|shop|store/i.test(combined)) score += 5;
  if (/자료|리포트|가이드|resource|guide|docs/i.test(combined)) score += 4;

  return score;
}

export function selectCandidatePages(homepage: PageSnapshot, maxPages = 8) {
  const seen = new Set<string>([homepage.url]);
  const selected: Array<{ url: string; pageType: CrawlPageType }> = [{ url: homepage.url, pageType: "home" }];
  const candidates: Array<{ url: string; pageType: CrawlPageType; priority: number }> = [];

  for (const link of homepage.links) {

    const nextUrl = absoluteUrl(homepage.url, link.href);

    if (!nextUrl) {
      continue;
    }

    const next = new URL(nextUrl);
    const root = new URL(homepage.url);

    if (next.hostname !== root.hostname || seen.has(nextUrl)) {
      continue;
    }

    if (next.pathname === "/" || next.pathname === "") {
      continue;
    }

    if (next.search && !isContentQuery(next)) {
      continue;
    }

    if (shouldSkipCandidate(nextUrl, link.text)) {
      continue;
    }

    const pageType = inferPageType(nextUrl, `${link.text} ${next.pathname}`);

    const priority = candidatePriority(nextUrl, link.text);

    if (pageType === "other" && priority < 5) {
      continue;
    }

    seen.add(nextUrl);
    candidates.push({
      url: nextUrl,
      pageType: pageType === "other" ? "feature" : pageType,
      priority
    });
  }

  for (const candidate of candidates.sort((a, b) => b.priority - a.priority).slice(0, maxPages - 1)) {
    selected.push({
      url: candidate.url,
      pageType: candidate.pageType
    });
  }

  return selected;
}

export async function crawlSite(targetUrl: string, onProgress?: CrawlProgressCallback) {
  const homepage = await fetchPageSnapshot(targetUrl, "home");

  if (homepage.statusCode >= 400) {
    throw new Error(`Homepage fetch failed with status ${homepage.statusCode}.`);
  }

  let completed = 1;
  let total = 1;

  await onProgress?.({
    phase: "homepage",
    completed,
    total,
    url: homepage.url
  });

  const selected = selectCandidatePages(homepage);
  const pages: PageSnapshot[] = [homepage];
  const seen = new Set<string>([homepage.url]);
  total = Math.max(selected.length, 1);

  for (const candidate of selected.slice(1)) {
    try {
      const snapshot = await fetchPageSnapshot(candidate.url, candidate.pageType, false);
      if (!seen.has(snapshot.url)) {
        seen.add(snapshot.url);
        pages.push(snapshot);
      }
    } catch {
      // Ignore non-critical subpage failures in V1.
    } finally {
      completed += 1;
      await onProgress?.({
        phase: "core",
        completed,
        total,
        url: candidate.url
      });
    }
  }

  const secondPass = pages
    .slice(1)
    .flatMap((page) => selectCandidatePages(page, 3).slice(1))
    .filter((candidate) => !seen.has(candidate.url))
    .slice(0, 4);

  total += secondPass.length;

  for (const candidate of secondPass) {
    try {
      const snapshot = await fetchPageSnapshot(candidate.url, candidate.pageType, false);
      if (!seen.has(snapshot.url)) {
        seen.add(snapshot.url);
        pages.push(snapshot);
      }
    } catch {
      // Ignore non-critical deeper-page failures in V1.
    } finally {
      completed += 1;
      await onProgress?.({
        phase: "deep",
        completed,
        total,
        url: candidate.url
      });
    }
  }

  return pages;
}
