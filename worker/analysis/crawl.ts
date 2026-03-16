import { load } from "cheerio";
import { PlaywrightCrawler, RequestQueue } from "crawlee";

import type { CrawlPageType, LinkCandidate, PageSnapshot } from "./types";
import { getOctaMemoryPriorityUrls, isOctaMemoryIgnoredUrl } from "./octa-memory";

type CrawlProgressCallback = (progress: {
  phase: "homepage" | "core" | "deep";
  completed: number;
  total: number;
  url: string;
}) => Promise<void> | void;

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36";

const preferredPageTypes: { pageType: CrawlPageType; patterns: RegExp[] }[] = [
  { pageType: "about", patterns: [/\/about(\/|$)/i, /\/company(\/|$)/i, /about|company|소개|회사|단체/i] },
  { pageType: "pricing", patterns: [/\/pricing(\/|$)/i, /\/plans(\/|$)/i, /pricing|plans|요금|수수료|가격/i] },
  { pageType: "feature", patterns: [/\/feature(s)?(\/|$)/i, /\/solution(s)?(\/|$)/i, /feature|solution|service|기능|서비스/i] },
  { pageType: "product", patterns: [/\/product(s)?(\/|$)/i, /product|service|program|상품|제품|프로그램/i] },
  { pageType: "category", patterns: [/\/shop(\/|$)/i, /\/store(\/|$)/i, /\/collection(s)?(\/|$)/i, /shop|store|카테고리/i] },
  { pageType: "blog", patterns: [/\/blog(\/|$)/i, /blog|news|뉴스|블로그/i] },
  { pageType: "resource", patterns: [/\/resource(s)?(\/|$)/i, /\/guides(\/|$)/i, /\/docs(\/|$)/i, /resource|guide|docs|가이드|문서|리소스/i] },
  { pageType: "contact", patterns: [/\/contact(\/|$)/i, /\/demo(\/|$)/i, /contact|demo|문의|상담|요청/i] }
];

const utilityPathPattern =
  /\/(cart|checkout|logout|account|my-page|mypage|privacy|policy|terms|term|search|wishlist|orderinquiry|order-history|password_lost)(\/|\.|$)/i;
const utilityTextPattern =
  /\b(logout|privacy|policy|terms|cart|checkout|wishlist|order inquiry|my account)\b|개인정보|이용약관|id\/pw/i;
const ctaPattern =
  /\b(start|book|buy|shop|contact|get|try|request|subscribe|talk|schedule|download|learn|login|sign up|register|trade|deposit|withdraw|apply|apply now|post job|save job|scrap)\b|회원가입|로그인|문의|상담|거래하기|입금|출금|시작하기|구독|지원하기|입사지원|공고 등록|채용공고 등록|스크랩/i;
const signupPattern = /(sign up|register|회원가입|가입하기|join|지원하기|입사지원|공고 등록|채용공고 등록)/i;
const pricingPattern = /(pricing|plans|fees|price|요금|수수료|가격)/i;
const appDownloadPattern = /(download|app store|google play|앱 다운로드|앱스토어|구글플레이)/i;
const DATE_PATTERN = /\b(20\d{2}[-./]\d{1,2}[-./]\d{1,2}|\d{4}년\s*\d{1,2}월\s*\d{1,2}일)\b/;
const SOCIAL_DOMAIN_PATTERN = /(youtube\.com|youtu\.be|x\.com|twitter\.com|linkedin\.com|instagram\.com|facebook\.com|threads\.net|tiktok\.com)/i;
const COMMUNITY_DOMAIN_PATTERN = /(discord\.gg|discord\.com|t\.me|telegram\.me|open\.kakao\.com|cafe\.naver\.com|band\.us)/i;
const JOB_ROUTE_PATTERN = /\/(job|jobs|recruit|recruits|hire|hiring|position|resume|company-info|business|biz|employer|recruit-service|interview|salary|career)(\/|$)/i;
const JOB_TEXT_PATTERN = /job|jobs|recruit|hiring|resume|cv|apply|post job|company info|채용|공고|지원하기|입사지원|기업서비스|공고등록|이력서|면접후기|연봉|커리어/i;
const JOB_POSTING_NOISE_PATTERN =
  /(정규직|계약직|인턴|아르바이트|신입|경력|학력|급여|연봉|월급|시급|마감|D-\d+|서울|경기|부산|대전|대구|광주|울산|재택|상시채용|채용시|즉시지원|상세요강)/i;
const SUPPORT_OR_LEGAL_PATH_PATTERN = /\/(help|support|faq|customer|customerservice|legal|terms|policy|privacy|notice|announcements?)(\/|$)/i;
const STREAMING_ROUTE_PATTERN = /\/(browse|watch|signup|join|plans|membership|login|profiles?)(\/|$)/i;
const STREAMING_TEXT_PATTERN = /stream|streaming|watch|episode|series|movie|tv show|membership|plan|join now|watch now|프로필|시청|멤버십|요금제|지금 가입|로그인/i;

function trimText(value: string) {
  return value.replace(/\s+/g, " ").trim();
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

function inferPageType(url: string, text: string): CrawlPageType {
  const combined = `${url} ${text}`;
  if (SUPPORT_OR_LEGAL_PATH_PATTERN.test(url) || /help center|customer support|고객센터|도움말|faq|legal|terms|privacy/i.test(combined)) {
    return "resource";
  }
  if (STREAMING_ROUTE_PATTERN.test(url) || STREAMING_TEXT_PATTERN.test(combined)) {
    return "feature";
  }
  if (/\/(job|jobs|recruit|recruits|hire|hiring|position)(\/|$)/i.test(url) || JOB_TEXT_PATTERN.test(combined)) {
    return "job_listing";
  }
  if (/\/(business|biz|employer|recruit-service)(\/|$)/i.test(url) || /기업서비스|채용공고 등록|공고등록|인재검색|채용관리/i.test(combined)) {
    return "employer_service";
  }
  if (/\/(resume|cv|profile)(\/|$)/i.test(url) || /resume|cv|이력서|지원현황|프로필/i.test(combined)) {
    return "resume";
  }
  if (/\/(company-info|corp)(\/|$)/i.test(url) || /company info|기업정보|회사정보|채용정보/i.test(combined)) {
    return "company_profile";
  }
  if (/\/(interview|salary|career|story|community)(\/|$)/i.test(url) || /면접후기|연봉|커리어|취업|직무|합격후기/i.test(combined)) {
    return "job_content";
  }
  for (const candidate of preferredPageTypes) {
    if (candidate.patterns.some((pattern) => pattern.test(url) || pattern.test(text))) {
      return candidate.pageType;
    }
  }

  return "other";
}

function shouldSkipCandidate(nextUrl: string, linkText: string) {
  if (isOctaMemoryIgnoredUrl(nextUrl)) return true;
  try {
    const url = new URL(nextUrl);
    const combined = `${url.pathname} ${linkText}`;
    return utilityPathPattern.test(combined) || utilityTextPattern.test(linkText);
  } catch {
    return utilityPathPattern.test(nextUrl) || utilityTextPattern.test(linkText);
  }
}

function candidatePriority(nextUrl: string, linkText: string) {
  const combined = `${nextUrl} ${linkText}`;
  let score = 0;

  if (/about|company|소개|회사|단체/i.test(combined)) score += 6;
  if (JOB_ROUTE_PATTERN.test(nextUrl) || JOB_TEXT_PATTERN.test(combined)) score += 10;
  if (/기업서비스|공고등록|채용공고 등록|인재검색|지원자/i.test(combined)) score += 9;
  if (/resume|cv|이력서|지원현황|프로필/i.test(combined)) score += 7;
  if (/company info|기업정보|회사정보|채용정보/i.test(combined)) score += 6;
  if (/solution|service|program|기능|서비스|제품/i.test(combined)) score += 8;
  if (/blog|news|guide|docs|notice|공지|뉴스|가이드|문서/i.test(combined)) score += 5;
  if (/contact|apply|문의|상담|요청|참여/i.test(combined)) score += 7;
  if (/product|collection|shop|store|상품|카테고리|쇼핑/i.test(combined)) score += 5;
  if (/security|compliance|policy|terms|aboutus|support|help|고객지원|보안|신고|규정/i.test(combined)) score += 7;
  if (/trade|market|orderbook|wallet|deposit|withdraw|staking|earn|거래|시장|입출금|지갑|스테이킹/i.test(combined)) score += 9;

  return score;
}

function pickVisibleText($: ReturnType<typeof load>) {
  const clone = load($.html());
  clone("script,style,noscript,svg").remove();
  return trimText(clone("body").text()).slice(0, 20000);
}

function pickHeroText($: ReturnType<typeof load>) {
  const candidates = ["main h1", "header h1", "h1", "[data-testid*=hero]", "[class*=hero]", "main p"];
  for (const selector of candidates) {
    const text = trimText($(selector).first().text());
    if (text.length >= 20) return text.slice(0, 320);
  }
  return "";
}

function isUsefulContentBlock(text: string) {
  if (text.length < 18 || text.length > 240) return false;
  if (utilityTextPattern.test(text) || /개인정보|이용약관|copyright|all rights reserved/i.test(text)) return false;
  if (JOB_POSTING_NOISE_PATTERN.test(text) && text.length > 40) return false;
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
      if (isUsefulContentBlock(text)) blocks.push(text);
    });
  }

  if (!blocks.length) {
    $("main, article, section")
      .find("div, p, li")
      .each((_, element) => {
        const text = trimText($(element).text());
        if (isUsefulContentBlock(text)) blocks.push(text);
      });
  }

  return Array.from(new Set(blocks)).slice(0, 18);
}

function pickNavItems($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("header a, nav a, [role=navigation] a, footer a, header button, nav button")
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 1)
        .slice(0, 24)
    )
  );
}

function pickSectionLabels($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("main h1, main h2, main h3, section h1, section h2, section h3, [role=heading]")
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 2)
        .slice(0, 20)
    )
  );
}

function pickCtaTexts($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $("a, button, input[type=submit]")
        .map((_, element) => {
          if (element.tagName === "input") return trimText($(element).attr("value") || "");
          return trimText($(element).text());
        })
        .get()
        .filter((text) => text.length > 1 && ctaPattern.test(text))
        .slice(0, 20)
    )
  );
}

function pickHeadingList($: ReturnType<typeof load>, selector: string, limit: number) {
  return Array.from(
    new Set(
      $(selector)
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter((text) => text.length > 1)
        .slice(0, limit)
    )
  );
}

function pickImageAlts($: ReturnType<typeof load>) {
  return $("img")
    .map((_, element) => trimText($(element).attr("alt") || ""))
    .get()
    .filter(Boolean)
    .slice(0, 50);
}

function pickLinks($: ReturnType<typeof load>, baseUrl: string): LinkCandidate[] {
  const root = new URL(baseUrl);
  const results: LinkCandidate[] = [];

  $("a[href]").each((_, element) => {
    const href = absoluteUrl(baseUrl, $(element).attr("href") || "");
    const text = trimText($(element).text());
    if (!href) return;

    try {
      const next = new URL(href);
      results.push({
        href,
        text,
        isInternal: next.hostname === root.hostname,
        isExternal: next.hostname !== root.hostname
      });
    } catch {
      results.push({ href, text });
    }
  });

  return results;
}

function pickMetaName($: ReturnType<typeof load>, name: string) {
  return trimText($(`meta[name="${name}"]`).attr("content") || "");
}

function pickMetaProperty($: ReturnType<typeof load>, property: string) {
  return trimText($(`meta[property="${property}"]`).attr("content") || "");
}

function pickStructuredDataTypes(html: string) {
  const types = Array.from(html.matchAll(/"@type"\s*:\s*"([^"]+)"/g)).map((match) => trimText(match[1]));
  return Array.from(new Set(types)).slice(0, 12);
}

function pickOpenGraphTags($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $('meta[property^="og:"]')
        .map((_, element) => trimText($(element).attr("property") || ""))
        .get()
        .filter(Boolean)
    )
  );
}

function pickTwitterTags($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $('meta[name^="twitter:"]')
        .map((_, element) => trimText($(element).attr("name") || ""))
        .get()
        .filter(Boolean)
    )
  );
}

function pickHreflangUrls($: ReturnType<typeof load>, baseUrl: string) {
  return Array.from(
    new Set(
      $('link[rel="alternate"][hreflang]')
        .map((_, element) => absoluteUrl(baseUrl, $(element).attr("href") || ""))
        .get()
        .filter((value): value is string => Boolean(value))
    )
  ).slice(0, 20);
}

function pickBreadcrumbs($: ReturnType<typeof load>) {
  return Array.from(
    new Set(
      $('[aria-label*="breadcrumb" i] a, nav[class*="breadcrumb" i] a, [class*="breadcrumb" i] a')
        .map((_, element) => trimText($(element).text()))
        .get()
        .filter(Boolean)
    )
  ).slice(0, 12);
}

function inferContentType($: ReturnType<typeof load>) {
  const hasVideo = $("video, iframe[src*='youtube'], iframe[src*='vimeo']").length > 0;
  const listCount = $("main li, article li, section li").length;
  const paragraphCount = $("main p, article p, section p").length;

  if (hasVideo && (listCount > 8 || paragraphCount > 6)) return "mixed";
  if (hasVideo) return "video";
  if (listCount > paragraphCount * 1.5 && listCount >= 6) return "list";
  if (paragraphCount >= 4 && listCount >= 4) return "mixed";
  return "text";
}

function inferPublishedAt($: ReturnType<typeof load>, html: string) {
  const candidates = [
    $('meta[property="article:published_time"]').attr("content"),
    $('meta[name="article:published_time"]').attr("content"),
    $("time[datetime]").first().attr("datetime")
  ];

  const first = candidates.find((value) => value && trimText(value).length > 4);
  if (first) return trimText(first);

  const textMatch = html.match(DATE_PATTERN);
  return textMatch?.[0] || null;
}

function inferUpdatedAt($: ReturnType<typeof load>, html: string) {
  const candidates = [
    $('meta[property="article:modified_time"]').attr("content"),
    $('meta[name="article:modified_time"]').attr("content"),
    $('meta[name="last-modified"]').attr("content")
  ];

  const first = candidates.find((value) => value && trimText(value).length > 4);
  if (first) return trimText(first);

  const textMatch = html.match(DATE_PATTERN);
  return textMatch?.[0] || null;
}

function buildSnapshotFromHtml(url: string, html: string, pageType: CrawlPageType, pageDepth: number): PageSnapshot {
  const $ = load(html);
  const title = trimText($("title").first().text());
  const metaDescription = pickMetaName($, "description");
  const canonical = trimText($('link[rel="canonical"]').attr("href") || "");
  const metaRobots = pickMetaName($, "robots");
  const links = pickLinks($, url);
  const internalLinkCount = links.filter((link) => link.isInternal).length;
  const externalLinkCount = links.filter((link) => link.isExternal).length;
  const imageCount = $("img").length;
  const imageAlts = pickImageAlts($);
  const scriptCount = $("script").length;
  const htmlSize = Buffer.byteLength(html, "utf8");
  const lazyImageCount = $("img[loading='lazy'], img[data-src], img[data-lazy-src]").length;
  const structuredDataTypes = pickStructuredDataTypes(html);
  const openGraphTags = pickOpenGraphTags($);
  const twitterTags = pickTwitterTags($);
  const h1Headings = pickHeadingList($, "h1", 8);
  const h2Headings = pickHeadingList($, "h2", 16);
  const h3Headings = pickHeadingList($, "h3", 16);
  const visibleText = pickVisibleText($);

  return {
    url,
    pageType,
    pageDepth,
    statusCode: 200,
    title,
    metaDescription,
    canonical,
    metaRobots,
    hreflangUrls: pickHreflangUrls($, url),
    html,
    visibleText,
    textLength: visibleText.length,
    headings: [...h1Headings, ...h2Headings, ...h3Headings].slice(0, 24),
    h1Headings,
    h2Headings,
    h3Headings,
    navItems: pickNavItems($),
    ctaTexts: pickCtaTexts($),
    links,
    imageAlts,
    imageCount,
    imageAltCount: imageAlts.length,
    heroText: pickHeroText($),
    sectionLabels: pickSectionLabels($),
    contentHighlights: pickContentHighlights($),
    contentType: inferContentType($),
    publishedAt: inferPublishedAt($, html),
    updatedAt: inferUpdatedAt($, html),
    hasStructuredData: structuredDataTypes.length > 0 || html.includes("application/ld+json"),
    structuredDataTypes,
    hasOpenGraph: openGraphTags.length > 0,
    openGraphTags,
    hasTwitterCards: twitterTags.length > 0,
    twitterTags,
    hasCanonical: Boolean(canonical),
    hasViewport: Boolean(pickMetaName($, "viewport")),
    scriptCount,
    htmlSize,
    lazyImageCount,
    internalLinkCount,
    externalLinkCount,
    breadcrumbs: pickBreadcrumbs($),
    usesJsRendering: html.includes("__NEXT_DATA__") || html.includes("_next/static") || html.includes('id="root"') || html.includes('id="__next"'),
    formsCount: $("form").length,
    priceLinks: uniqLinks(links.filter((link) => pricingPattern.test(`${link.text} ${link.href}`))),
    appDownloadLinks: uniqLinks(links.filter((link) => appDownloadPattern.test(`${link.text} ${link.href}`))),
    signupLinks: uniqLinks(links.filter((link) => signupPattern.test(`${link.text} ${link.href}`))),
    socialLinks: uniqLinks(links.filter((link) => SOCIAL_DOMAIN_PATTERN.test(link.href))),
    communityLinks: uniqLinks(links.filter((link) => COMMUNITY_DOMAIN_PATTERN.test(link.href))),
    isIndexable: !/noindex/i.test(metaRobots)
  };
}

function uniqLinks(links: LinkCandidate[]) {
  return Array.from(new Set(links.map((link) => link.href))).slice(0, 20);
}

async function launchBrowser() {
  const { chromium } = await import("playwright");

  try {
    return await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--disable-http2", "--disable-blink-features=AutomationControlled"]
    });
  } catch {
    return chromium.launch({ headless: true });
  }
}

export async function fetchPageSnapshot(url: string, pageType: CrawlPageType): Promise<PageSnapshot> {
  const browser = await launchBrowser();

  try {
    const page = await browser.newPage({
      ignoreHTTPSErrors: true,
      userAgent: browserUserAgent,
      locale: "ko-KR"
    });

    await page.setExtraHTTPHeaders({
      "accept-language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      "upgrade-insecure-requests": "1"
    });

    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", {
        get: () => undefined
      });
    });

    let response;
    try {
      response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const fallbackUrl = await tryHttpFallback(url);

      if (fallbackUrl && fallbackUrl !== url && isCertificateErrorMessage(message)) {
        response = await page.goto(fallbackUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      } else {
        throw error;
      }
    }
    await page.waitForLoadState("networkidle", { timeout: 7000 }).catch(() => undefined);
    const finalUrl = page.url();
    const html = await page.content();
    const snapshot = buildSnapshotFromHtml(finalUrl, html, pageType, 0);
    snapshot.statusCode = response?.status() ?? 200;
    return snapshot;
  } finally {
    await browser.close();
  }
}

function isCertificateErrorMessage(message: string) {
  return /ERR_CERT_AUTHORITY_INVALID|ERR_CERT_COMMON_NAME_INVALID|ERR_CERT_DATE_INVALID|SSL|ERR_HTTP_RESPONSE_CODE_FAILURE/i.test(message);
}

async function tryHttpFallback(url: string) {
  try {
    const current = new URL(url);
    if (current.protocol !== "https:") return null;
    current.protocol = "http:";
    return current.toString();
  } catch {
    return null;
  }
}

function buildFallbackSeedUrls(targetUrl: string) {
  try {
    const root = new URL(targetUrl);
    const priorityUrls = getOctaMemoryPriorityUrls(targetUrl);
    const candidates = [
      "/about",
      "/company",
      "/about-us",
      "/join",
      "/signup",
      "/plans",
      "/browse",
      "/watch",
      "/login",
      "/service",
      "/services",
      "/products",
      "/blog",
      "/news",
      "/security",
      "/compliance",
      "/notice"
    ];

    return Array.from(
      new Set([
        ...priorityUrls,
        ...candidates.map((pathname) => new URL(pathname, root).toString())
      ])
    ).filter((url) => !isOctaMemoryIgnoredUrl(url));
  } catch {
    return [];
  }
}

export function selectCandidatePages(homepage: PageSnapshot, maxPages = 30) {
  const seen = new Set<string>([homepage.url]);
  const selected: Array<{ url: string; pageType: CrawlPageType }> = [{ url: homepage.url, pageType: "home" }];
  const candidates: Array<{ url: string; pageType: CrawlPageType; priority: number }> = [];

  for (const link of homepage.links) {
    const nextUrl = absoluteUrl(homepage.url, link.href);
    if (!nextUrl) continue;

    const next = new URL(nextUrl);
    const root = new URL(homepage.url);

    if (next.hostname !== root.hostname || seen.has(nextUrl)) continue;
    if (next.pathname === "/" || next.pathname === "") continue;
    if (shouldSkipCandidate(nextUrl, link.text)) continue;

    const pageType = inferPageType(nextUrl, `${link.text} ${next.pathname}`);
    const priority = candidatePriority(nextUrl, link.text);
    if (pageType === "other" && priority < 5) continue;

    seen.add(nextUrl);
    candidates.push({
      url: nextUrl,
      pageType: pageType === "other" ? "feature" : pageType,
      priority
    });
  }

  for (const seedUrl of buildFallbackSeedUrls(homepage.url)) {
    if (seen.has(seedUrl)) continue;
    seen.add(seedUrl);
    candidates.push({
      url: seedUrl,
      pageType: inferPageType(seedUrl, seedUrl),
      priority: candidatePriority(seedUrl, seedUrl)
    });
  }

  for (const candidate of candidates.sort((a, b) => b.priority - a.priority).slice(0, maxPages - 1)) {
    selected.push({ url: candidate.url, pageType: candidate.pageType });
  }

  return selected;
}

export async function crawlSite(targetUrl: string, onProgress?: CrawlProgressCallback) {
  const queue = await RequestQueue.open(`octascout-${Date.now()}-${Buffer.from(targetUrl).toString("base64url").slice(0, 16)}`);
  await queue.addRequest({ url: targetUrl, userData: { pageType: "home" as CrawlPageType, depth: 0 } });

  const pages: PageSnapshot[] = [];
  const seen = new Set<string>();
  const maxPages = 30;
  const maxDepth = 3;
  let completed = 0;

  const crawler = new PlaywrightCrawler({
    requestQueue: queue,
    maxRequestsPerCrawl: maxPages,
    maxConcurrency: 1,
    headless: true,
    launchContext: {
      launchOptions: {
        channel: "chrome",
        headless: true,
        ignoreHTTPSErrors: true,
        args: ["--disable-http2", "--disable-blink-features=AutomationControlled"]
      }
    },
    browserPoolOptions: {
      useFingerprints: false
    },
    preNavigationHooks: [
      async ({ page }) => {
        await page.setExtraHTTPHeaders({
          "accept-language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
          "upgrade-insecure-requests": "1"
        });
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "webdriver", {
            get: () => undefined
          });
        });
      }
    ],
    async requestHandler({ request, page }) {
      const depth = Number(request.userData?.depth || 0);
      await page.waitForLoadState("networkidle", { timeout: 7000 }).catch(() => undefined);

      const finalUrl = page.url();
      if (seen.has(finalUrl)) return;

      const html = await page.content();
      const pageType = (request.userData?.pageType as CrawlPageType) || inferPageType(finalUrl, finalUrl);
      const snapshot = buildSnapshotFromHtml(finalUrl, html, pageType, depth);
      snapshot.statusCode = 200;

      seen.add(finalUrl);
      pages.push(snapshot);
      completed += 1;

      const phase = depth === 0 ? "homepage" : depth === 1 ? "core" : "deep";
      await onProgress?.({
        phase,
        completed,
        total: maxPages,
        url: finalUrl
      });

      if (depth >= maxDepth || pages.length >= maxPages) return;

      const candidates = selectCandidatePages(snapshot, maxPages).slice(1);

      for (const candidate of candidates) {
        if (seen.has(candidate.url)) continue;

        await queue.addRequest({
          url: candidate.url,
          uniqueKey: candidate.url,
          userData: {
            pageType: candidate.pageType,
            depth: depth + 1
          }
        });
      }

      if (depth === 0) {
        for (const seedUrl of buildFallbackSeedUrls(finalUrl)) {
          if (seen.has(seedUrl)) continue;

          await queue.addRequest({
            url: seedUrl,
            uniqueKey: seedUrl,
            userData: {
              pageType: inferPageType(seedUrl, seedUrl),
              depth: 1
            }
          });
        }
      }
    },
    failedRequestHandler({ request }) {
      void onProgress?.({
        phase: "deep",
        completed,
        total: maxPages,
        url: request.url
      });
    }
  });

  (crawler as unknown as {
    errorHandler: (context: { error?: unknown; request: { url?: string; userData?: unknown } }) => Promise<void>;
  }).errorHandler = async ({ error, request }) => {
    if (!error || !request.url) return;

    const message = error instanceof Error ? error.message : String(error);
    if (!isCertificateErrorMessage(message)) return;

    const fallbackUrl = await tryHttpFallback(request.url);
    if (!fallbackUrl || fallbackUrl === request.url) return;

    await queue.addRequest({
      url: fallbackUrl,
      uniqueKey: fallbackUrl,
      userData: (request.userData as Record<string, unknown> | undefined) ?? {}
    });
  };

  await crawler.run();

  if (!pages.length) {
    try {
      const homepage = await fetchPageSnapshot(targetUrl, "home");
      return [homepage];
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Homepage fetch failed. No pages could be crawled. Root cause: ${message}`);
    }
  }

  return pages;
}
