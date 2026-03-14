import { AnalysisForm } from "@/components/analysis-form";

export default function AnalyzePage() {
  return (
    <main className="space-y-6">
      <section className="panel px-6 py-8 md:px-8">
        <span className="eyebrow">새 분석</span>
        <h1 className="mt-4 text-3xl font-semibold md:text-5xl">경쟁사 URL 입력</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
          먼저 한 개 사이트부터 시작하세요. 워커가 핵심 페이지를 수집하고, 신호를 추출한 뒤,
          고정된 템플릿에 맞는 구조화 리포트로 정리합니다.
        </p>
      </section>

      <AnalysisForm />
    </main>
  );
}
