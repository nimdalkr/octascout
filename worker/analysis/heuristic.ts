import type { CompetitorAnalysisPayload, Confidence, EvidenceItem, SiteType } from "../../lib/types/report";
import type { AnalysisInput, PageSummary } from "./types";

const GENERIC = new Set([
  "about",
  "blog",
  "contact",
  "home",
  "learn more",
  "login",
  "menu",
  "pricing",
  "read more",
  "shop",
  "sign in",
  "sign up"
]);

const NOISE_PATTERN =
  /이용약관|개인정보처리방침|조회\s*\d*|집합일시|오류안내 페이지|page\s*\d+|^\d{1,4}$|^\d{1,2}:\d{2}$/i;
const VOLUNTEER_PATTERN =
  /(봉사|후원|기부|비영리|봉사시간|벽화|유기견|김장|환경정화|해외봉사|아동|청년|대학생|직장인)/i;

function uniq<T>(items: T[]) {
  return Array.from(new Set(items));
}

function compact(items: Array<string | null | undefined>) {
  return items.map((item) => (item || "").trim()).filter(Boolean);
}

function clean(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function low(text: string) {
  return clean(text).toLowerCase();
}

function evidence(
  label: string,
  detail: string,
  evidenceType: EvidenceItem["evidenceType"],
  confidence: Confidence,
  sourcePages: string[] = []
): EvidenceItem {
  return { label, detail, evidenceType, confidence, sourcePages };
}

function titleParts(title: string) {
  return title
    .split(/\|| - |:|·/)
    .map(clean)
    .filter(Boolean);
}

function domainTerms(domain: string) {
  return domain
    .split(/[.-]/)
    .map(low)
    .filter((item) => item.length >= 3);
}

function corpus(input: AnalysisInput) {
  return input.pageSummaries
    .flatMap((page) => [
      page.title,
      page.meta_description,
      page.hero_text,
      ...page.headings,
      ...page.nav_items,
      ...page.section_labels,
      ...page.content_highlights
    ])
    .join(" ");
}

function normalizePhrase(text: string) {
  const value = clean(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

  if (!value || value.length < 2 || value.length > 60) {
    return null;
  }

  if (GENERIC.has(low(value)) || NOISE_PATTERN.test(value) || /^https?:/i.test(value)) {
    return null;
  }

  return value;
}

function weightedPhrases(input: AnalysisInput) {
  const store = new Map<string, number>();

  const addWeight = (text: string, weight: number) => {
    const value = normalizePhrase(text);
    if (!value) {
      return;
    }

    store.set(value, (store.get(value) || 0) + weight);
  };

  for (const page of input.pageSummaries) {
    for (const part of titleParts(page.title)) {
      addWeight(part, page.page_type === "home" ? 6 : 4);
    }
    for (const item of page.headings) {
      addWeight(item, page.page_type === "home" ? 5 : 3);
    }
    for (const item of [...page.nav_items, ...page.section_labels, ...page.content_highlights]) {
      addWeight(item, 2);
    }
  }

  for (const item of [
    ...input.extractedSignals.keyword_candidates,
    ...input.extractedSignals.activity_candidates,
    ...input.extractedSignals.target_candidates,
    ...input.extractedSignals.conversion_candidates,
    ...input.extractedSignals.menu_candidates
  ]) {
    addWeight(item, 3);
  }

  return Array.from(store.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([phrase]) => phrase);
}

function detectCommunityVolunteerSite(input: AnalysisInput) {
  const text = corpus(input);

  return (
    VOLUNTEER_PATTERN.test(text) ||
    input.extractedSignals.activity_candidates.some((item) => VOLUNTEER_PATTERN.test(item)) ||
    input.extractedSignals.community_signals.length >= 2
  );
}

function siteTypeScore(input: AnalysisInput) {
  const text = low(corpus(input));
  const paths = input.extractedSignals.url_paths.join(" ").toLowerCase();
  const ctas = [
    ...input.extractedSignals.primary_cta_candidates,
    ...input.extractedSignals.conversion_candidates
  ]
    .join(" ")
    .toLowerCase();
  const pageTypes = new Set(input.pageSummaries.map((page) => page.page_type));
  const volunteerCommunity = detectCommunityVolunteerSite(input);
  const scores: Record<Exclude<SiteType, "mixed" | "unknown">, number> = {
    corporate_brand: 0,
    ecommerce_store: 0,
    saas_platform: 0,
    content_media: 0
  };

  if (/\b(add to cart|checkout|wishlist|sale|free shipping|shop now|product)\b/.test(text)) {
    scores.ecommerce_store += 5;
  }
  if (/(^|\/)(shop|store|product|products|category|collection)(\/|$)/i.test(paths)) {
    scores.ecommerce_store += 4;
  }
  if (/\b(book demo|free trial|software|platform|dashboard|api|workflow|automation|integrations)\b/.test(text)) {
    scores.saas_platform += 5;
  }
  if (pageTypes.has("pricing") || /\btrial|demo|get started\b/.test(ctas)) {
    scores.saas_platform += 3;
  }
  if (input.extractedSignals.content_hub_present || /\b(news|article|guide|newsletter|story|blog)\b/.test(text)) {
    scores.content_media += 4;
  }
  if (pageTypes.has("blog") || pageTypes.has("resource")) {
    scores.content_media += 2;
  }

  if (/\b(about us|services|contact|company|foundation|association|community|nonprofit|volunteer|donation)\b/.test(text)) {
    scores.corporate_brand += 4;
  }
  if (volunteerCommunity) {
    scores.corporate_brand += 6;
  }
  if (pageTypes.has("about") || pageTypes.has("contact")) {
    scores.corporate_brand += 2;
  }
  if (input.extractedSignals.community_signals.length >= 2) {
    scores.corporate_brand += 2;
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]) as Array<
    [Exclude<SiteType, "mixed" | "unknown">, number]
  >;
  const [topType, topScore] = ranked[0];
  const [, secondScore] = ranked[1];

  let siteType: SiteType = topType;
  if (topScore <= 1) {
    siteType = "unknown";
  } else if (secondScore >= 4 && topScore - secondScore <= 2) {
    siteType = "mixed";
  }

  let confidence: Confidence = "low";
  if (siteType !== "unknown" && topScore >= 8) {
    confidence = "high";
  } else if (siteType !== "unknown" && topScore >= 4) {
    confidence = "medium";
  }

  return { siteType, confidence, volunteerCommunity };
}

function siteName(input: AnalysisInput) {
  const home = input.pageSummaries[0];
  const domain = domainTerms(input.targetSite.root_domain);
  const parts = titleParts(home?.title || "");
  const first = parts.find((part) => {
    const value = low(part);
    return value.length >= 2 && !domain.includes(value);
  });

  return first || parts[0] || input.targetSite.root_domain;
}

function keywordBuckets(input: AnalysisInput, brandName: string) {
  const brandTokens = new Set([low(brandName), ...domainTerms(input.targetSite.root_domain)]);
  const weighted = weightedPhrases(input).filter((item) => !brandTokens.has(low(item)));
  const activities = uniq(input.extractedSignals.activity_candidates).filter((item) => !brandTokens.has(low(item)));
  const targets = uniq(input.extractedSignals.target_candidates).filter((item) => !brandTokens.has(low(item)));
  const conversions = uniq(input.extractedSignals.conversion_candidates).filter((item) => !brandTokens.has(low(item)));
  const trust = uniq(input.extractedSignals.trust_candidates).filter((item) => !brandTokens.has(low(item)));
  const menus = uniq(input.extractedSignals.menu_candidates).filter((item) => !brandTokens.has(low(item)));

  return {
    brand: uniq([brandName, ...domainTerms(input.targetSite.root_domain)]).slice(0, 5),
    nonBrand: uniq([...activities, ...targets, ...conversions, ...weighted]).slice(0, 10),
    category: uniq([...activities, ...menus, ...weighted]).slice(0, 10),
    problem: uniq(
      compact(input.pageSummaries.flatMap((page) => [page.hero_text, page.meta_description]))
        .filter((item) => /(봉사|후원|참여|신청|community|manage|improve|help|support)/i.test(item))
    ).slice(0, 4),
    feature: uniq([...menus, ...conversions, ...trust]).slice(0, 10)
  };
}

function pickHeadline(home: PageSummary | undefined, brandName: string) {
  return compact([...(home?.headings || []), home?.hero_text, home?.title, brandName]).find((item) => item.length >= 2) || brandName;
}

function pickSubheadline(home: PageSummary | undefined, headline: string) {
  return compact([home?.hero_text, home?.meta_description, ...(home?.content_highlights || [])]).find(
    (item) => low(item) !== low(headline)
  ) || "";
}

function primaryCta(input: AnalysisInput, communityVolunteer: boolean) {
  const candidates = uniq(
    [
      ...(input.pageSummaries[0]?.cta_texts || []),
      ...input.extractedSignals.primary_cta_candidates,
      ...input.extractedSignals.conversion_candidates,
      ...input.extractedSignals.menu_candidates
    ].filter(Boolean)
  );

  const preferredPatterns: Array<{ text: RegExp; type: string }> = [
    { text: /봉사\s*신청|신청하기|참여하기/i, type: "apply" },
    { text: /후원|기부/i, type: "donate" },
    { text: /회원가입|가입하기/i, type: "signup" },
    { text: /문의|연락/i, type: "contact" },
    { text: /learn more|더보기|소개/i, type: "learn_more" }
  ];

  for (const entry of preferredPatterns) {
    const found = candidates.find((item) => entry.text.test(item));
    if (found) {
      return { text: found, type: entry.type, placement: "hero" };
    }
  }

  if (communityVolunteer) {
    return { text: "봉사 신청", type: "apply", placement: "navigation" };
  }

  return {
    text: candidates[0] || "자세히 보기",
    type: "learn_more",
    placement: candidates.length ? "navigation" : "unknown"
  };
}

function audienceSignals(input: AnalysisInput, communityVolunteer: boolean) {
  const direct = uniq(
    input.extractedSignals.target_candidates.flatMap((item) =>
      Array.from(item.matchAll(/(대학생|직장인|청년|회원|학부모|기업|아동|청소년|지역주민|봉사자|후원자)/gi)).map(
        (match) => match[1]
      )
    )
  );

  if (!direct.length && communityVolunteer) {
    direct.push("대학생", "직장인", "청년");
  }

  const pain = uniq(
    [
      ...input.extractedSignals.activity_candidates,
      ...input.extractedSignals.conversion_candidates,
      ...input.extractedSignals.menu_candidates
    ].filter((item) => /(봉사 참여|후원|기부|커뮤니티|인증|활동후기|정기모임|신청)/i.test(item))
  ).slice(0, 4);

  return { primary: direct, pain };
}

function buildMenuGroups(input: AnalysisInput) {
  const items = uniq([
    ...input.extractedSignals.menu_candidates,
    ...input.pageSummaries.flatMap((page) => [...page.nav_items, ...page.section_labels, ...page.headings])
  ]).filter((item) => !NOISE_PATTERN.test(item));

  const groups = [
    {
      title: "단체 정보",
      pattern: /(소개|단체|클럽|회원등급|about|company)/i
    },
    {
      title: "봉사 참여",
      pattern: /(봉사|신청|모집|일정|정기모임|프로그램|참여)/i
    },
    {
      title: "커뮤니티",
      pattern: /(게시판|커뮤니티|가입인사|정보공유|수다|회원)/i
    },
    {
      title: "활동 후기",
      pattern: /(후기|활동기록|사진|리뷰|story)/i
    },
    {
      title: "후원 및 기부",
      pattern: /(후원|기부|영수증|계좌)/i
    },
    {
      title: "기타 기능",
      pattern: /(로그인|네이버|카카오|쇼핑몰|mall)/i
    }
  ];

  return groups
    .map((group) => ({
      title: group.title,
      items: uniq(items.filter((item) => group.pattern.test(item))).slice(0, 8)
    }))
    .filter((group) => group.items.length > 0);
}

function buildOperatingInfo(input: AnalysisInput) {
  const details = input.extractedSignals.contact_details;

  return {
    representatives: details.representatives,
    addresses: details.addresses,
    phones: details.phones,
    emails: details.emails,
    businessNumbers: details.business_numbers,
    bankAccounts: details.bank_accounts
  };
}

function buildUserFlow(input: AnalysisInput, communityVolunteer: boolean) {
  const flow = uniq(input.extractedSignals.user_flow_signals);

  if (flow.length) {
    return flow;
  }

  if (communityVolunteer) {
    return ["회원가입", "봉사 신청", "봉사 참여", "활동 후기 작성", "커뮤니티 활동"];
  }

  return ["홈페이지 방문", "주요 정보 확인", "문의 또는 다음 단계 이동"];
}

function buildTypeSpecificDetails(input: AnalysisInput, siteType: SiteType, communityVolunteer: boolean) {
  const operatingInfo = buildOperatingInfo(input);
  const menuGroups = buildMenuGroups(input);
  const userFlow = buildUserFlow(input, communityVolunteer);
  const sponsorCandidates = input.extractedSignals.sponsor_candidates.slice(0, 8);
  const cmsSignals = input.extractedSignals.cms_signals;
  const activityHighlights = input.extractedSignals.activity_candidates.slice(0, 10);

  return {
    siteCharacter: communityVolunteer
      ? "지역 기반 비영리 봉사단체 커뮤니티 사이트"
      : siteType === "ecommerce_store"
        ? "상품 판매 중심 커머스 사이트"
        : siteType === "saas_platform"
          ? "소프트웨어/플랫폼 소개 사이트"
          : siteType === "content_media"
            ? "콘텐츠 발행 중심 사이트"
            : "브랜드 또는 서비스 소개 사이트",
    activityHighlights,
    menuGroups,
    operatingInfo,
    sponsorCandidates,
    cmsSignals,
    communitySignals: input.extractedSignals.community_signals,
    userFlow,
    platformSummary:
      communityVolunteer && cmsSignals.length
        ? "커뮤니티 게시판 기반으로 운영되는 봉사 모집 플랫폼 성격이 강함"
        : communityVolunteer
          ? "봉사 모집과 커뮤니티 활동이 함께 작동하는 구조"
          : "일반적인 서비스 소개형 구조"
  };
}

function titlePatternSummary(patterns: string[]) {
  const values = uniq(patterns);
  if (!values.length) {
    return "타이틀 수집이 충분하지 않았습니다.";
  }
  if (values.length === 1 && values[0] === "pipe") {
    return "대부분 파이프(|) 구분 타이틀";
  }
  if (values.length === 1 && values[0] === "dash") {
    return "대부분 대시(-) 구분 타이틀";
  }
  if (values.length === 1) {
    return "대부분 단일 타이틀 구조";
  }
  return `타이틀 포맷이 페이지별로 혼합되어 있습니다 (${values.join(", ")}).`;
}

function metaDescriptionSummary(input: AnalysisInput) {
  const described = input.pageSummaries.filter((page) => page.meta_description).length;
  const total = input.pageSummaries.length || 1;
  const ratio = described / total;

  if (ratio >= 0.8) {
    return "대부분의 수집 페이지에 메타디스크립션이 있습니다.";
  }
  if (ratio >= 0.4) {
    return "일부 핵심 페이지에만 메타디스크립션이 있습니다.";
  }
  return "메타디스크립션 사용이 약합니다.";
}

function headingSummary(input: AnalysisInput) {
  const counts = input.pageSummaries.map((page) => page.headings.length);
  const avg = counts.length ? counts.reduce((sum, count) => sum + count, 0) / counts.length : 0;

  if (avg >= 6) {
    return "헤딩 구조가 비교적 촘촘합니다.";
  }
  if (avg >= 3) {
    return "핵심 페이지 기준 보통 수준의 헤딩 구조입니다.";
  }
  return "헤딩 구조가 얕은 편입니다.";
}

function urlSummary(input: AnalysisInput) {
  const paths = input.extractedSignals.url_paths.filter(Boolean);
  const deep = paths.filter((path) => path.split("/").filter(Boolean).length >= 2).length;

  if (!paths.length || paths.every((path) => path === "/")) {
    return "홈 중심의 얕은 URL 구조입니다.";
  }
  if (input.extractedSignals.cms_signals.length) {
    return "게시판/CMS 경로가 함께 보이는 구조입니다.";
  }
  return deep > 0 ? "보조 페이지가 있는 다층 URL 구조입니다." : "상위 페이지 위주의 얕은 URL 구조입니다.";
}

function internalLinking(input: AnalysisInput) {
  if (input.pageSummaries.length >= 8) {
    return "깊이 있는 하위 페이지와 게시판 링크가 연결됩니다.";
  }
  if (input.pageSummaries.length >= 4) {
    return "핵심 메뉴에서 보조 페이지로 이어지는 보통 수준 구조입니다.";
  }
  return "홈페이지 의존도가 높은 구조입니다.";
}

function seoCoverageStats(input: AnalysisInput) {
  const total = input.pageSummaries.length || 1;
  const titlePages = input.pageSummaries.filter((page) => Boolean(page.title)).length;
  const metaPages = input.pageSummaries.filter((page) => Boolean(page.meta_description)).length;
  const headingPages = input.pageSummaries.filter((page) => page.headings.length > 0).length;
  const landingPages = input.pageSummaries.filter((page) => ["home", "about", "feature", "product", "resource", "blog"].includes(page.page_type)).length;

  return {
    total,
    titlePages,
    metaPages,
    headingPages,
    landingPages,
    titleRatio: titlePages / total,
    metaRatio: metaPages / total,
    headingRatio: headingPages / total
  };
}

function buildSeoAnalysis(input: AnalysisInput) {
  const stats = seoCoverageStats(input);
  const actions: EvidenceItem[] = [];
  const results: EvidenceItem[] = [];
  const opportunities: EvidenceItem[] = [];

  if (stats.titleRatio >= 0.8) {
    actions.push(
      evidence("타이틀 최적화", `${stats.titlePages}/${stats.total}개 페이지에 title이 확인됩니다.`, "observed", "high")
    );
  }
  if (stats.metaRatio >= 0.6) {
    actions.push(
      evidence("메타디스크립션 작성", `${stats.metaPages}/${stats.total}개 페이지에 메타디스크립션이 들어가 있습니다.`, "observed", "high")
    );
  }
  if (stats.headingRatio >= 0.7) {
    actions.push(
      evidence("헤딩 구조 운영", `${stats.headingPages}/${stats.total}개 페이지에서 H1/H2/H3 구조가 확인됩니다.`, "observed", "medium")
    );
  }
  if (input.extractedSignals.content_hub_present) {
    actions.push(evidence("콘텐츠 허브 운영", "블로그·게시판·리소스형 페이지가 함께 존재합니다.", "observed", "medium"));
  }
  if (input.extractedSignals.canonical_present) {
    actions.push(evidence("canonical 사용", "중복 URL 정리를 위한 canonical 태그가 일부 페이지에 보입니다.", "observed", "medium"));
  }
  if (input.extractedSignals.open_graph_present) {
    actions.push(evidence("소셜 메타 태그", "Open Graph 태그가 확인되어 공유 미리보기 관리를 하고 있습니다.", "observed", "medium"));
  }
  if (input.extractedSignals.structured_data_present) {
    actions.push(evidence("구조화 데이터", "검색엔진 이해를 돕는 structured data 신호가 확인됩니다.", "observed", "medium"));
  }

  results.push(
    evidence(
      "검색엔진 이해도",
      stats.titleRatio >= 0.8 && stats.metaRatio >= 0.6
        ? "핵심 페이지 기준 기본 on-page SEO 요소는 비교적 갖춰져 있습니다."
        : "기본 on-page SEO 요소가 일부 페이지에만 적용되어 일관성은 약합니다.",
      "derived",
      stats.titleRatio >= 0.8 ? "medium" : "low"
    )
  );
  results.push(
    evidence(
      "랜딩 확장성",
      stats.landingPages >= 5
        ? "홈 외에도 여러 진입 페이지가 있어 키워드 확장 여지가 있습니다."
        : "홈페이지 의존도가 높아 검색 랜딩 확장성은 제한적입니다.",
      "derived",
      stats.landingPages >= 5 ? "medium" : "medium"
    )
  );
  results.push(
    evidence(
      "콘텐츠 신호",
      input.extractedSignals.content_hub_present
        ? "게시판·후기·리소스형 콘텐츠가 있어 장기적으로 롱테일 키워드 확보에 유리합니다."
        : "콘텐츠 허브가 약해 브랜드 외 키워드 확장은 제한될 수 있습니다.",
      "derived",
      "medium"
    )
  );

  if (!input.extractedSignals.structured_data_present) {
    opportunities.push(evidence("구조화 데이터 부족", "Schema markup 신호가 확인되지 않았습니다.", "observed", "medium"));
  }
  if (!input.extractedSignals.canonical_present) {
    opportunities.push(evidence("canonical 부족", "canonical 태그가 일관되게 확인되지 않았습니다.", "observed", "medium"));
  }
  if (input.extractedSignals.cms_signals.length) {
    opportunities.push(
      evidence("CMS URL 구조", "게시판 기반 URL 구조가 검색 랜딩 구조를 분산시킬 수 있습니다.", "derived", "medium")
    );
  }
  if (stats.metaRatio < 0.6) {
    opportunities.push(evidence("메타 커버리지", "메타디스크립션 적용 범위가 아직 넓지 않습니다.", "observed", "medium"));
  }
  if (stats.landingPages <= 3) {
    opportunities.push(evidence("랜딩 깊이", "검색 유입을 받을 수 있는 주제별 랜딩 페이지 수가 적습니다.", "derived", "medium"));
  }

  const foundationLevel: "strong" | "moderate" | "weak" =
    actions.length >= 5 && opportunities.length <= 1
      ? "strong"
      : actions.length >= 3
        ? "moderate"
        : "weak";

  const resultSummary =
    foundationLevel === "strong"
      ? "기본 SEO 작업은 비교적 잘 갖춰져 있으며, 검색엔진이 사이트 구조를 이해하기 쉬운 상태로 보입니다."
      : foundationLevel === "moderate"
        ? "기본 on-page SEO 작업은 일부 되어 있지만, 랜딩 확장성과 구조화 보완이 더 필요해 보입니다."
        : "SEO 기초 작업은 제한적으로 보이며, 현재 구조만으로는 검색 확장성이 약할 가능성이 높습니다.";

  return {
    foundationLevel,
    actions: actions.slice(0, 6),
    results: results.slice(0, 4),
    opportunities: opportunities.slice(0, 5),
    resultSummary
  };
}

function buildStrengths(input: AnalysisInput, communityVolunteer: boolean) {
  const items: EvidenceItem[] = [];

  if (input.extractedSignals.activity_candidates.length >= 4) {
    items.push(
      evidence(
        "활동 다양성",
        `확인된 활동 유형이 ${input.extractedSignals.activity_candidates.slice(0, 5).join(", ")} 등으로 다양합니다.`,
        "observed",
        "high"
      )
    );
  }
  if (input.extractedSignals.community_signals.length) {
    items.push(evidence("커뮤니티 구조", "회원 게시판과 후기 중심의 커뮤니티 운영 신호가 보입니다.", "observed", "high"));
  }
  if (input.extractedSignals.sponsor_candidates.length) {
    items.push(
      evidence(
        "협력 네트워크",
        `후원·협력 기관 후보가 ${input.extractedSignals.sponsor_candidates.slice(0, 4).join(", ")} 등으로 확인됩니다.`,
        "observed",
        "medium"
      )
    );
  }
  if (communityVolunteer && input.extractedSignals.contact_details.bank_accounts.length) {
    items.push(evidence("후원 운영 명확성", "후원 계좌 또는 기부 관련 운영 정보가 노출됩니다.", "observed", "medium"));
  }

  return items.slice(0, 4);
}

function buildWeakSpots(input: AnalysisInput, communityVolunteer: boolean) {
  const items: EvidenceItem[] = [];

  if (!input.extractedSignals.structured_data_present) {
    items.push(evidence("구조화 데이터 부족", "Schema markup 신호가 확인되지 않았습니다.", "observed", "medium"));
  }
  if (!input.extractedSignals.canonical_present) {
    items.push(evidence("canonical 부족", "canonical 태그가 일관되게 확인되지 않았습니다.", "observed", "medium"));
  }
  if (communityVolunteer && input.extractedSignals.cms_signals.length) {
    items.push(evidence("게시판 의존 구조", "게시판/CMS 구조가 강해 랜딩 페이지형 설득 구조는 상대적으로 약할 수 있습니다.", "derived", "medium"));
  }
  if (!input.extractedSignals.sponsor_candidates.length && !input.extractedSignals.testimonials_present) {
    items.push(evidence("신뢰 신호 제한", "후원사·후기·수치형 신뢰 신호가 충분히 드러나지 않습니다.", "observed", "medium"));
  }

  return items.slice(0, 4);
}

export function buildHeuristicPayload(input: AnalysisInput): CompetitorAnalysisPayload {
  const scored = siteTypeScore(input);
  const brandName = siteName(input);
  const keywords = keywordBuckets(input, brandName);
  const headline = pickHeadline(input.pageSummaries[0], brandName);
  const subheadline = pickSubheadline(input.pageSummaries[0], headline);
  const communityVolunteer = scored.volunteerCommunity;
  const cta = primaryCta(input, communityVolunteer);
  const audience = audienceSignals(input, communityVolunteer);
  const activities = input.extractedSignals.activity_candidates.slice(0, 8);
  const typeSpecificDetails = buildTypeSpecificDetails(input, scored.siteType, communityVolunteer);
  const strengths = buildStrengths(input, communityVolunteer);
  const weakSpots = buildWeakSpots(input, communityVolunteer);
  const seoAnalysis = buildSeoAnalysis(input);

  const primaryOffer =
    communityVolunteer && activities.length
      ? `${activities.slice(0, 3).join(", ")} 중심의 봉사 활동 운영`
      : activities[0] || keywords.nonBrand[0] || brandName;

  const businessModel = communityVolunteer
    ? "비영리 봉사단체 커뮤니티 운영"
    : scored.siteType === "ecommerce_store"
      ? "상품 판매형 커머스"
      : scored.siteType === "saas_platform"
        ? "소프트웨어 도입 유도형"
        : scored.siteType === "content_media"
          ? "콘텐츠/미디어 운영형"
          : "브랜드·서비스 소개형";

  const trustSignals: EvidenceItem[] = [];
  if (input.extractedSignals.case_studies_present) {
    trustSignals.push(evidence("활동 후기", "후기/사례성 콘텐츠가 사이트 내에서 확인됩니다.", "observed", "high"));
  }
  if (input.extractedSignals.sponsor_candidates.length) {
    trustSignals.push(
      evidence(
        "후원 및 협력 기관",
        `${input.extractedSignals.sponsor_candidates.slice(0, 4).join(", ")} 등의 기관명이 확인됩니다.`,
        "observed",
        "medium"
      )
    );
  }
  if (input.extractedSignals.contact_details.bank_accounts.length) {
    trustSignals.push(evidence("후원 정보", "후원 계좌 또는 기부 관련 정보가 노출됩니다.", "observed", "medium"));
  }
  if (input.extractedSignals.metrics_present) {
    trustSignals.push(evidence("수치형 신호", "명수·시간·횟수 등 수치형 정보가 일부 노출됩니다.", "observed", "medium"));
  }
  if (!trustSignals.length) {
    trustSignals.push(evidence("신뢰 신호", "뚜렷한 후기·기관명·수치형 신뢰 신호는 제한적으로 보입니다.", "observed", "medium"));
  }

  return {
    meta: {
      siteName: brandName,
      url: input.targetSite.resolved_url,
      siteType: scored.siteType,
      analysisDate: new Date().toISOString(),
      pagesCrawled: input.pageSummaries.length,
      confidence: scored.confidence
    },
    executiveSummary: {
      summary: communityVolunteer
        ? `${brandName}는 봉사자 모집, 커뮤니티 운영, 후원 관리를 함께 수행하는 지역 기반 봉사 커뮤니티 사이트로 보입니다.`
        : `${brandName}는 ${primaryOffer} 중심의 ${businessModel} 사이트로 보입니다.`,
      businessModel,
      primaryConversionGoal: cta.text,
      topFindings: [
        evidence("사이트 성격", typeSpecificDetails.siteCharacter as string, "derived", scored.confidence),
        evidence("주요 활동", activities.slice(0, 4).join(", ") || primaryOffer, "observed", activities.length ? "high" : "medium"),
        evidence("주요 흐름", (typeSpecificDetails.userFlow as string[]).join(" → "), "derived", "medium")
      ]
    },
    siteIdentity: {
      siteCategory:
        communityVolunteer ? "비영리 봉사 커뮤니티" : scored.siteType === "unknown" ? "판단 보류" : scored.siteType,
      businessModel,
      mainPurpose: communityVolunteer
        ? "봉사자 모집, 커뮤니티 형성, 후원 유도를 동시에 수행합니다."
        : `방문자를 "${cta.text}" 행동으로 이동시키는 것이 핵심 목적입니다.`,
      positioningSummary: subheadline || headline
    },
    coreOffer: {
      primaryOffer,
      secondaryOffers: activities.slice(3, 7),
      offerCategories: uniq([...activities, ...keywords.category]).slice(0, 8),
      pricingVisible: input.extractedSignals.pricing_visible,
      offerClarity: activities.length >= 3 ? "clear" : activities.length >= 1 ? "moderate" : "unclear"
    },
    messaging: {
      headline,
      subheadline,
      valuePropositions: [
        ...(subheadline
          ? [evidence("메인 카피", subheadline, "observed", "medium", [input.pageSummaries[0]?.url || input.targetSite.resolved_url])]
          : []),
        ...(activities[0] ? [evidence("활동 범위", activities.slice(0, 4).join(", "), "observed", "high")] : []),
        ...(communityVolunteer
          ? [evidence("운영 구조", "봉사 모집과 커뮤니티, 후원 기능이 함께 보입니다.", "derived", "medium")]
          : [])
      ].slice(0, 3),
      differentiators: [
        ...(input.extractedSignals.contact_details.bank_accounts.length
          ? [evidence("후원 운영", "후원 계좌와 기부 관련 운영 정보가 노출됩니다.", "observed", "medium")]
          : []),
        ...(input.extractedSignals.community_signals.length
          ? [evidence("회원 커뮤니티", "가입 인사·게시판·후기 구조가 커뮤니티 성격을 강화합니다.", "observed", "high")]
          : []),
        ...(input.extractedSignals.cms_signals.length
          ? [evidence("플랫폼 특징", input.extractedSignals.cms_signals[0], "observed", "medium")]
          : [])
      ].slice(0, 3),
      toneSummary: communityVolunteer ? "커뮤니티와 참여 중심의 안내형 톤입니다." : "브랜드 또는 서비스 소개 중심의 설명형 톤입니다."
    },
    audience: {
      primarySegments: (audience.primary.length ? audience.primary : ["방문자"]).slice(0, 4).map((item) =>
        evidence("주요 타깃", item, "inferred", audience.primary.length ? "high" : "low")
      ),
      secondarySegments: communityVolunteer
        ? [evidence("보조 타깃", "후원자 및 지역 협력 기관", "inferred", "medium")]
        : [],
      painPoints: audience.pain.map((item) => evidence("핵심 니즈", item, "derived", "medium")),
      jobToBeDone: communityVolunteer
        ? "봉사 참여자를 모집하고 활동 참여 이후 커뮤니티와 후기 작성으로 이어지게 합니다."
        : "방문자가 사이트의 핵심 오퍼를 이해하고 다음 단계 행동을 하게 합니다."
    },
    conversion: {
      primaryCta: cta,
      secondaryCtas: uniq(
        [...input.extractedSignals.conversion_candidates, ...input.extractedSignals.menu_candidates].filter(
          (item) => item !== cta.text
        )
      )
        .slice(0, 4)
        .map((item) => ({
          text: item,
          type: /후원|기부/i.test(item) ? "donate" : /가입|로그인/i.test(item) ? "signup" : "other",
          placement: "navigation"
        })),
      ctaPlacementSummary:
        input.pageSummaries[0]?.cta_texts.length || input.extractedSignals.menu_candidates.length
          ? `메인 진입점에서 ${uniq([...input.pageSummaries[0]?.cta_texts || [], ...input.extractedSignals.menu_candidates]).slice(0, 4).join(", ")} 같은 행동 유도가 보입니다.`
          : "명확한 CTA는 약하지만 메뉴 구조를 통해 참여 동선이 이어집니다.",
      leadCapturePresent: input.extractedSignals.lead_capture_present,
      conversionFlow: buildUserFlow(input, communityVolunteer).join(" → ")
    },
    informationArchitecture: {
      mainNavigation: input.pageSummaries[0]?.nav_items || [],
      footerSummary: communityVolunteer ? "후원·로그인·커뮤니티 링크 중심의 운영 정보가 함께 보입니다." : "푸터 정보는 제한적으로 수집되었습니다.",
      keyPageTypes: uniq(input.pageSummaries.map((page) => page.page_type)),
      homepageSectionOrder: input.extractedSignals.homepage_section_order,
      internalLinkingStyle: internalLinking(input)
    },
    trustSignals: {
      testimonialsPresent: input.extractedSignals.testimonials_present,
      clientLogosPresent: input.extractedSignals.client_logos_present || input.extractedSignals.sponsor_candidates.length > 0,
      metricsPresent: input.extractedSignals.metrics_present,
      certificationsPresent: input.extractedSignals.certifications_present,
      caseStudiesPresent: input.extractedSignals.case_studies_present,
      trustSummary: input.extractedSignals.sponsor_candidates.length
        ? "후원·협력 기관, 후기, 운영 정보가 신뢰 신호로 작동합니다."
        : "후기와 운영 정보 위주의 제한적 신뢰 신호가 보입니다.",
      signals: trustSignals
    },
    seo: {
      titlePattern: titlePatternSummary(input.extractedSignals.title_patterns),
      metaDescriptionUsage: metaDescriptionSummary(input),
      headingStructure: headingSummary(input),
      urlStructure: urlSummary(input),
      contentHubPresent: input.extractedSignals.content_hub_present,
      internalLinkingDepth: input.pageSummaries.length >= 8 ? "deep" : input.pageSummaries.length >= 4 ? "moderate" : "shallow",
      seoFoundationLevel: seoAnalysis.foundationLevel,
      seoActionsTaken: seoAnalysis.actions,
      seoObservedResults: seoAnalysis.results,
      seoResultSummary: seoAnalysis.resultSummary,
      seoOpportunities: seoAnalysis.opportunities
    },
    visualBrand: {
      designTone: input.extractedSignals.cms_signals.length ? "전통적인 커뮤니티/CMS 기반 레이아웃 가능성이 높습니다." : "일반적인 랜딩 또는 정보 제공형 레이아웃으로 보입니다.",
      imageryPattern: input.extractedSignals.case_studies_present ? "활동 후기나 기록 이미지 중심 가능성이 높습니다." : "시각 패턴은 제한적으로 추정됩니다.",
      colorSummary: "비시각 크롤링 모드에서는 색상 체계를 정확히 판단하지 않습니다.",
      layoutDensity: input.pageSummaries[0]?.section_labels.length >= 7 ? "dense" : "balanced",
      designIntent: communityVolunteer ? "참여와 커뮤니티 탐색을 함께 유도하는 구조입니다." : "핵심 정보 전달 중심 구조입니다."
    },
    keywordMap: {
      brandKeywords: keywords.brand,
      nonBrandKeywords: keywords.nonBrand,
      categoryKeywords: keywords.category,
      problemKeywords: keywords.problem,
      featureKeywords: keywords.feature,
      intentSummary: communityVolunteer
        ? "키워드는 활동명, 타깃, 전환 행동, 신뢰 신호가 함께 섞인 커뮤니티형 구조를 보입니다."
        : "키워드는 브랜드와 핵심 서비스 의도가 함께 나타납니다."
    },
    typeSpecific: {
      siteType: scored.siteType,
      details: typeSpecificDetails
    },
    finalInsights: {
      strengths,
      weakSpots,
      differentiationSignal: (typeSpecificDetails.platformSummary as string) || activities[0] || primaryOffer,
      openQuestions: [
        communityVolunteer
          ? "후원 및 협력 기관 정보가 얼마나 깊은 하위 페이지까지 연결되는가?"
          : "핵심 오퍼가 실제 전환 페이지까지 얼마나 일관되게 이어지는가?",
        input.extractedSignals.case_studies_present
          ? "후기 콘텐츠가 신규 참여 전환까지 실제로 연결되는가?"
          : "신뢰를 강화할 사례·후기 콘텐츠를 어디에 추가할 수 있는가?"
      ]
    }
  };
}
