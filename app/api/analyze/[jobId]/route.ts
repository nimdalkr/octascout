import { NextResponse } from "next/server";

import { getAnalysisJob } from "@/lib/server/reports";
import { UrlValidationError } from "@/lib/server/url";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const job = await getAnalysisJob(jobId);

    if (!job) {
      return NextResponse.json(
        {
          error: {
            code: "JOB_NOT_FOUND",
            message: "해당 ID의 분석 작업이 없습니다."
          }
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      job_id: job.jobId,
      report_id: job.reportId,
      status: job.status,
      progress_percent: job.progressPercent,
      current_stage: job.currentStage,
      created_at: job.createdAt,
      updated_at: job.updatedAt,
      target_url: job.targetUrl,
      resolved_url: job.resolvedUrl,
      site_type: job.siteType,
      error: job.error
    });
  } catch (error) {
    if (error instanceof UrlValidationError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message
          }
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "JOB_FETCH_FAILED",
          message: "분석 작업 정보를 불러오지 못했습니다."
        }
      },
      { status: 500 }
    );
  }
}
