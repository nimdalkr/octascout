import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="panel px-6 py-10 md:px-8">
      <span className="eyebrow">404</span>
      <h1 className="mt-4 text-3xl font-semibold">리포트를 찾을 수 없습니다</h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
        요청한 리포트가 현재 저장소에 존재하지 않습니다.
      </p>
      <Link
        href="/reports"
        className="mt-6 inline-flex rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white"
      >
        리포트 목록으로
      </Link>
    </main>
  );
}
