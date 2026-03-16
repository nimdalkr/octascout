import { NextResponse } from "next/server";

import { listReports } from "@/lib/server/reports";
import type { SiteType } from "@/lib/types/report";

const allowedSiteTypes = new Set<SiteType>([
  "exchange_platform",
  "streaming_service",
  "platform_service",
  "marketplace",
  "tool_utility",
  "landing_leadgen",
  "community",
  "agency_service",
  "corporate_brand",
  "ecommerce_store",
  "saas_platform",
  "content_media",
  "mixed",
  "unknown"
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("page_size") ?? "20");
  const status = searchParams.get("status");
  const siteTypeParam = searchParams.get("site_type");
  const query = searchParams.get("q");
  const siteType = siteTypeParam && allowedSiteTypes.has(siteTypeParam as SiteType)
    ? (siteTypeParam as SiteType)
    : null;

  const result = await listReports({
    page,
    pageSize,
    status,
    siteType,
    query
  });

  return NextResponse.json({
    items: result.items.map((report: (typeof result.items)[number]) => ({
      report_id: report.reportId,
      job_id: report.jobId,
      label: report.label,
      target_url: report.targetUrl,
      site_name: report.siteName,
      site_type: report.siteType,
      status: report.status,
      created_at: report.createdAt,
      updated_at: report.updatedAt
    })),
    pagination: {
      page: result.pagination.page,
      page_size: result.pagination.pageSize,
      total_items: result.pagination.totalItems,
      total_pages: result.pagination.totalPages
    }
  });
}
