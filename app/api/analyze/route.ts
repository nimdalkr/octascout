import { NextResponse } from "next/server";

import { createAnalysisRequest } from "@/lib/server/reports";
import { UrlValidationError } from "@/lib/server/url";

export async function POST(request: Request) {
  const body = (await request.json()) as { url?: string; label?: string };

  if (!body.url) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_URL",
          message: "유효한 웹사이트 URL을 입력해 주세요."
        }
      },
      { status: 400 }
    );
  }

  try {
    const result = await createAnalysisRequest({
      url: body.url,
      label: body.label
    });

    if (result.duplicate) {
      return NextResponse.json(
        {
          error: {
            code: "DUPLICATE_ACTIVE_ANALYSIS",
            message: "이 URL에 대한 분석이 이미 진행 중입니다."
          },
          job_id: result.job.jobId,
          report_id: result.reportId
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        job_id: result.job.jobId,
        report_id: result.reportId,
        status: result.job.status,
        url: result.job.targetUrl,
        created_at: result.job.createdAt
      },
      { status: 202 }
    );
  } catch (error) {
    if (error instanceof UrlValidationError) {
      const status = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 400;

      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message
          }
        },
        { status }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "ANALYSIS_CREATE_FAILED",
          message: "분석 작업을 생성하지 못했습니다."
        }
      },
      { status: 500 }
    );
  }
}
