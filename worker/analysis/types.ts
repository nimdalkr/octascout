export type CrawlPageType =
  | "home"
  | "about"
  | "pricing"
  | "product"
  | "feature"
  | "category"
  | "job_listing"
  | "company_profile"
  | "employer_service"
  | "resume"
  | "job_content"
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
  isInternal?: boolean;
  isExternal?: boolean;
}

export interface PageSnapshot {
  url: string;
  pageType: CrawlPageType;
  pageDepth: number;
  statusCode: number;
  title: string;
  metaDescription: string;
  canonical: string;
  metaRobots: string;
  hreflangUrls: string[];
  html: string;
  visibleText: string;
  textLength: number;
  headings: string[];
  h1Headings: string[];
  h2Headings: string[];
  h3Headings: string[];
  navItems: string[];
  ctaTexts: string[];
  links: LinkCandidate[];
  imageAlts: string[];
  imageCount: number;
  imageAltCount: number;
  heroText: string;
  sectionLabels: string[];
  contentHighlights: string[];
  contentType: "text" | "video" | "list" | "mixed";
  publishedAt: string | null;
  updatedAt: string | null;
  hasStructuredData: boolean;
  structuredDataTypes: string[];
  hasOpenGraph: boolean;
  openGraphTags: string[];
  hasTwitterCards: boolean;
  twitterTags: string[];
  hasCanonical: boolean;
  hasViewport: boolean;
  scriptCount: number;
  htmlSize: number;
  lazyImageCount: number;
  internalLinkCount: number;
  externalLinkCount: number;
  breadcrumbs: string[];
  usesJsRendering: boolean;
  formsCount: number;
  priceLinks: string[];
  appDownloadLinks: string[];
  signupLinks: string[];
  socialLinks: string[];
  communityLinks: string[];
  isIndexable: boolean;
}

export interface PageSummary {
  page_type: CrawlPageType;
  url: string;
  title: string;
  meta_description: string;
  canonical: string;
  robots_meta: string;
  indexable: boolean;
  text_length: number;
  page_depth: number;
  hero_text: string;
  headings: string[];
  h1_headings: string[];
  h2_headings: string[];
  h3_headings: string[];
  cta_texts: string[];
  nav_items: string[];
  section_labels: string[];
  content_highlights: string[];
  content_type: "text" | "video" | "list" | "mixed";
  primary_topic: string;
  key_terms: string[];
  internal_link_count: number;
  external_link_count: number;
  related_pages: string[];
  image_count: number;
  image_alt_coverage: number;
  structured_data_types: string[];
  has_open_graph: boolean;
  has_twitter_cards: boolean;
  published_at: string | null;
  updated_at: string | null;
}

export interface PageSeoInventoryItem {
  url: string;
  page_type: CrawlPageType;
  page_depth: number;
  title: string;
  status_code?: number;
  meta_description_present: boolean;
  canonical_url?: string;
  canonical_present: boolean;
  robots_meta: string;
  indexable: boolean;
  text_length: number;
  h1_count: number;
  h2_count: number;
  h3_count: number;
  internal_link_count: number;
  external_link_count: number;
  image_count: number;
  images_without_alt?: number;
  image_alt_coverage: number;
  text_ratio_percent?: number;
  dom_size?: number;
  html_size?: number;
  html_size_rendered?: number;
  lighthouse_seo_score?: number;
  lighthouse_performance_score?: number;
  structured_data_types: string[];
  has_open_graph: boolean;
  has_twitter_cards: boolean;
  has_hreflang: boolean;
}

export interface TopicClusterItem {
  topic: string;
  page_count: number;
  sample_pages: string[];
}

export interface UrlPatternGroup {
  pattern: string;
  count: number;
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
  page_seo_inventory: PageSeoInventoryItem[];
  content_structure: {
    topic_clusters: TopicClusterItem[];
    page_type_distribution: Record<string, number>;
    average_text_length: number;
    updated_pages: number;
    video_pages: number;
    list_pages: number;
    landing_pages: number;
  };
  site_architecture: {
    total_pages: number;
    max_depth: number;
    average_depth: number;
    hub_pages: string[];
    orphan_candidates: string[];
    breadcrumb_present_pages: number;
    url_pattern_groups: UrlPatternGroup[];
    internal_link_network_density: "dense" | "moderate" | "sparse";
  };
  conversion_signals: {
    cta_texts: string[];
    signup_links: string[];
    pricing_links: string[];
    app_download_links: string[];
    forms_present_pages: number;
    conversion_page_count: number;
    informational_page_count: number;
    hybrid_page_count: number;
  };
  trust_signal_details: {
    customer_proof_pages: number;
    certification_pages: number;
    partner_mentions: string[];
    company_info_pages: number;
    security_mentions: number;
    compliance_mentions: number;
  };
  channel_signals: {
    blog_present: boolean;
    social_links: string[];
    newsletter_present: boolean;
    community_links: string[];
    video_pages: number;
    traffic_channel_hypotheses: string[];
  };
  technical_seo: {
    robots_txt_present: boolean | null;
    sitemap_xml_present: boolean | null;
    js_rendered_pages: number;
    viewport_pages: number;
    lazy_image_pages: number;
    avg_html_size: number;
    avg_script_count: number;
    twitter_meta_present: boolean;
    hreflang_pages: number;
    noindex_pages: number;
    site_audit_pages: number;
    site_audit_version: string | null;
    avg_lighthouse_seo_score: number | null;
    avg_lighthouse_performance_score: number | null;
    pages_missing_meta_description: number;
    pages_missing_canonical: number;
    pages_with_multiple_h1: number;
    total_images_without_alt: number;
    avg_text_ratio_percent: number | null;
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
