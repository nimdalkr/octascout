import Link from "next/link";

import { AnalysisForm } from "@/components/analysis-form";

const featureCards = [
  {
    title: "사이트 유형을 가리지 않는 분석",
    body: "기업 홈페이지, 쇼핑몰, SaaS, 플랫폼까지 같은 기준으로 읽고 공통 리포트 형식으로 정리합니다."
  },
  {
    title: "메시지와 구조를 함께 해석",
    body: "핵심 오퍼, 주요 타깃, CTA 흐름, 신뢰 신호, SEO 구조를 한 화면에서 바로 확인할 수 있습니다."
  },
  {
    title: "보고서 형태로 바로 활용",
    body: "자유 응답이 아니라 고정된 리포트 템플릿으로 출력해서 내부 공유와 비교 분석에 바로 쓸 수 있습니다."
  }
];

export default function HomePage() {
  return (
    <main className="space-y-8">
      <section className="panel overflow-hidden">
        <div className="grid gap-8 px-6 py-8 md:grid-cols-[1.1fr_0.9fr] md:px-10 md:py-12">
          <div className="space-y-5">
            <span className="eyebrow">메인에서 바로 URL 분석</span>
            <div className="space-y-4">
              <h1 className="max-w-3xl text-4xl leading-tight md:text-6xl">
                URL 입력만으로 간단 마케팅 분석
              </h1>
              <p className="max-w-2xl text-base leading-7 text-[var(--muted)] md:text-lg">
                사이트 유형, 핵심 상품·서비스, 주요 키워드, CTA, 신뢰 장치, SEO 구조를 빠르게 읽고
                바로 리포트로 정리합니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="badge">URL 하나로 바로 분석 시작</span>
              <Link
                href="/reports/mock-acme"
                className="rounded-full border border-[var(--border)] px-5 py-3 text-sm font-semibold"
              >
                샘플 리포트 보기
              </Link>
            </div>
          </div>
          <AnalysisForm />
        </div>
      </section>

      <section className="grid-cards">
        {featureCards.map((card) => (
          <article key={card.title} className="panel p-6">
            <h2 className="text-2xl font-semibold">{card.title}</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{card.body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
