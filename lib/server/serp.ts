import { getReportById } from "@/lib/server/reports";
import type { CompetitorAnalysisPayload } from "@/lib/types/report";
import type { SerpProvider, SerpQuerySnapshot, SerpResultItem, SerpSnapshotResponse } from "@/lib/types/serp";

function uniq(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function keywordSeeds(payload: CompetitorAnalysisPayload) {
  return uniq([
    ...payload.keywordMap.nonBrandKeywords,
    ...payload.keywordMap.categoryKeywords,
    ...payload.keywordMap.featureKeywords
  ]).slice(0, 3);
}

function hasGoogleSerpConfig() {
  return Boolean(process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_ENGINE_ID);
}

function hasNaverSerpConfig() {
  return Boolean(process.env.NAVER_SEARCH_CLIENT_ID && process.env.NAVER_SEARCH_CLIENT_SECRET);
}

async function fetchGoogleSerp(query: string): Promise<SerpQuerySnapshot> {
  const url = new URL("https://www.googleapis.com/customsearch/v1");
  url.searchParams.set("key", process.env.GOOGLE_CSE_API_KEY || "");
  url.searchParams.set("cx", process.env.GOOGLE_CSE_ENGINE_ID || "");
  url.searchParams.set("q", query);
  url.searchParams.set("num", "5");

  const response = await fetch(url.toString(), {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Google SERP fetch failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as {
    items?: Array<{ title?: string; link?: string; snippet?: string; displayLink?: string }>;
  };

  const results: SerpResultItem[] = (payload.items || []).slice(0, 5).map((item, index) => ({
    title: item.title || "",
    link: item.link || "",
    snippet: item.snippet || "",
    displayLink: item.displayLink || "",
    rank: index + 1
  }));

  return {
    query,
    provider: "google",
    results
  };
}

async function fetchNaverSerp(query: string): Promise<SerpQuerySnapshot> {
  const url = new URL("https://openapi.naver.com/v1/search/webkr.json");
  url.searchParams.set("query", query);
  url.searchParams.set("display", "5");
  url.searchParams.set("start", "1");
  url.searchParams.set("sort", "sim");

  const response = await fetch(url.toString(), {
    cache: "no-store",
    headers: {
      "X-Naver-Client-Id": process.env.NAVER_SEARCH_CLIENT_ID || "",
      "X-Naver-Client-Secret": process.env.NAVER_SEARCH_CLIENT_SECRET || ""
    }
  });

  if (!response.ok) {
    throw new Error(`Naver SERP fetch failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as {
    items?: Array<{ title?: string; link?: string; description?: string }>;
  };

  const stripHtml = (value: string) => value.replace(/<[^>]+>/g, "").trim();

  const results: SerpResultItem[] = (payload.items || []).slice(0, 5).map((item, index) => ({
    title: stripHtml(item.title || ""),
    link: item.link || "",
    snippet: stripHtml(item.description || ""),
    rank: index + 1
  }));

  return {
    query,
    provider: "naver",
    results
  };
}

export async function getSerpSnapshotForReport(reportId: string): Promise<SerpSnapshotResponse | null> {
  const report = await getReportById(reportId);

  if (!report || report.status !== "completed" || !report.reportPayload) {
    return null;
  }

  const payload = report.reportPayload;
  const keywords = keywordSeeds(payload);
  const providers: SerpProvider[] = [];
  const unavailableReasons: string[] = [];

  if (hasGoogleSerpConfig()) {
    providers.push("google");
  } else {
    unavailableReasons.push("Google Custom Search API 설정이 없습니다.");
  }

  if (hasNaverSerpConfig()) {
    providers.push("naver");
  } else {
    unavailableReasons.push("Naver Search API 설정이 없습니다.");
  }

  if (!providers.length || !keywords.length) {
    return {
      reportId,
      keywords,
      providers,
      snapshots: [],
      unavailableReasons
    };
  }

  const snapshotTasks: Promise<SerpQuerySnapshot>[] = [];

  for (const provider of providers) {
    for (const keyword of keywords) {
      snapshotTasks.push(provider === "google" ? fetchGoogleSerp(keyword) : fetchNaverSerp(keyword));
    }
  }

  const settled = await Promise.allSettled(snapshotTasks);
  const snapshots: SerpQuerySnapshot[] = [];

  for (const item of settled) {
    if (item.status === "fulfilled") {
      snapshots.push(item.value);
    } else {
      unavailableReasons.push(item.reason instanceof Error ? item.reason.message : "SERP 조회 중 오류가 발생했습니다.");
    }
  }

  return {
    reportId,
    keywords,
    providers,
    snapshots,
    unavailableReasons: uniq(unavailableReasons)
  };
}
