import { NextResponse } from "next/server";

import { getReportById } from "@/lib/server/reports";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> }
) {
  const { reportId } = await params;
  const report = await getReportById(reportId);

  if (!report) {
    return NextResponse.json(
      {
        error: {
          code: "REPORT_NOT_FOUND",
          message: "해당 ID의 리포트가 없습니다."
        }
      },
      { status: 404 }
    );
  }

  if (report.status !== "completed" || !report.reportPayload) {
    return NextResponse.json(
      {
        error: {
          code: "REPORT_NOT_READY",
          message: "리포트 분석이 아직 완료되지 않았습니다."
        },
        report_id: report.reportId,
        job_id: report.jobId,
        status: report.status
      },
      { status: 409 }
    );
  }

  return NextResponse.json({
    report_id: report.reportId,
    job_id: report.jobId,
    status: report.status,
    label: report.label,
    created_at: report.createdAt,
    updated_at: report.updatedAt,
    target_url: report.targetUrl,
    resolved_url: report.resolvedUrl,
    site_type: report.siteType,
    analysis_version: report.analysisVersion,
    report_payload: report.reportPayload
  });
}
