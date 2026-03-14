import { NextResponse } from "next/server";

import { getSerpSnapshotForReport } from "@/lib/server/serp";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> }
) {
  const { reportId } = await params;
  const snapshot = await getSerpSnapshotForReport(reportId);

  if (!snapshot) {
    return NextResponse.json(
      {
        error: {
          code: "REPORT_NOT_READY",
          message: "완료된 리포트에서만 검색결과 스냅샷을 조회할 수 있습니다."
        }
      },
      { status: 409 }
    );
  }

  return NextResponse.json({
    report_id: snapshot.reportId,
    keywords: snapshot.keywords,
    providers: snapshot.providers,
    snapshots: snapshot.snapshots,
    unavailable_reasons: snapshot.unavailableReasons
  });
}
