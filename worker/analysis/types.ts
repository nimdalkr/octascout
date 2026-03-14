export type CrawlPageType =
  | "home"
  | "about"
  | "pricing"
  | "product"
  | "feature"
  | "category"
  | "blog"
  | "resource"
  | "contact"
  | "other";

export interface AnalyzeSiteJobPayload {
  jobId: string;
  reportId: string;
  targetUrl: string;
}

export interface LinkCandidate {
  href: string;
  text: string;
}

export interface PageSnapshot {
  url: string;
  pageType: CrawlPageType;
  statusCode: number;
  title: string;
  metaDescription: string;
  canonical: string;
  html: string;
  visibleText: string;
  headings: string[];
  navItems: string[];
  ctaTexts: string[];
  links: LinkCandidate[];
  imageAlts: string[];
  heroText: string;
  sectionLabels: string[];
  contentHighlights: string[];
  hasStructuredData: boolean;
  hasOpenGraph: boolean;
  hasCanonical: boolean;
}

export interface PageSummary {
  page_type: CrawlPageType;
  url: string;
  title: string;
  meta_description: string;
  hero_text: string;
  headings: string[];
  cta_texts: string[];
  nav_items: string[];
  section_labels: string[];
  content_highlights: string[];
}

export interface ExtractedSignals {
  pricing_visible: boolean;
  content_hub_present: boolean;
  testimonials_present: boolean;
  client_logos_present: boolean;
  metrics_present: boolean;
  certifications_present: boolean;
  case_studies_present: boolean;
  structured_data_present: boolean;
  canonical_present: boolean;
  open_graph_present: boolean;
  lead_capture_present: boolean;
  primary_cta_candidates: string[];
  homepage_section_order: string[];
  keyword_candidates: string[];
  title_patterns: string[];
  url_paths: string[];
  activity_candidates: string[];
  target_candidates: string[];
  conversion_candidates: string[];
  trust_candidates: string[];
  menu_candidates: string[];
  sponsor_candidates: string[];
  cms_signals: string[];
  community_signals: string[];
  user_flow_signals: string[];
  contact_details: {
    representatives: string[];
    phones: string[];
    emails: string[];
    addresses: string[];
    business_numbers: string[];
    bank_accounts: string[];
  };
}

export interface AnalysisInput {
  targetSite: {
    input_url: string;
    resolved_url: string;
    root_domain: string;
  };
  pageSummaries: PageSummary[];
  extractedSignals: ExtractedSignals;
}

export interface RepairSectionInput {
  sectionName: string;
  validationError: string;
  siteType: string;
  relevantEvidence: Record<string, unknown>;
  currentSectionValue?: unknown;
}
