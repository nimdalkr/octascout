export type SerpProvider = "google" | "naver";

export interface SerpResultItem {
  title: string;
  link: string;
  snippet: string;
  displayLink?: string;
  rank: number;
}

export interface SerpQuerySnapshot {
  query: string;
  provider: SerpProvider;
  results: SerpResultItem[];
}

export interface SerpSnapshotResponse {
  reportId: string;
  keywords: string[];
  providers: SerpProvider[];
  snapshots: SerpQuerySnapshot[];
  unavailableReasons: string[];
}
