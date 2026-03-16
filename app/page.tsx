import { AnalysisForm } from "@/components/analysis-form";

const featureCards = [
  {
    icon: "01",
    title: "사이트 타입부터 빠르게 고정",
    body: "기업형, 쇼핑몰, 플랫폼, 거래소, 커뮤니티를 같은 프레임으로 읽되, 결과는 비즈니스 모델 기준으로 다시 정리합니다."
  },
  {
    icon: "02",
    title: "문어처럼 깊게 훑는 구조 분석",
    body: "표면 카피만 읽지 않고 메뉴, CTA, 내부 구조, 기술 SEO, 채널 신호까지 이어 붙여 실제 마케팅 구조로 보여줍니다."
  },
  {
    icon: "03",
    title: "블루와 핑크의 브랜드 리포트",
    body: "노션식 정리 화면이 아니라, 바로 공유하고 싶은 강한 시각 톤의 리포트 경험으로 재구성했습니다."
  }
];

export default function HomePage() {
  return (
    <main className="space-y-8">
      <section className="panel overflow-hidden px-6 py-8 md:px-10 md:py-12">
        <div className="hero-grid">
          <div className="hero-copy space-y-6">
            <span className="eyebrow">Deep-Scan Marketing Intelligence</span>

            <div className="space-y-4">
              <h1 className="hero-title">
                <span className="hero-gradient">문어처럼 깊게</span>
                <br />
                사이트를 읽는
                <br />
                OctaScout
              </h1>

              <p className="hero-lead">
                URL 하나만 넣으면 사이트 타입, 핵심 서비스, 타깃, 전환 구조, 콘텐츠 구조, SEO 기반까지 한 번에 정리합니다.
                파란 심해 톤 위에 핑크 신호를 얹어, 차갑지만 인상적인 분석 경험으로 다시 설계했습니다.
              </p>
            </div>

          </div>

          <div className="hero-stage panel">
            <div className="hero-stage-grid md:grid-cols-2">
              <div className="hero-stat-card">
                <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Core Read</div>
                <strong>비즈니스 모델 → 전환 구조 → SEO</strong>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">핵심 서비스와 목적을 먼저 고정한 뒤 구조와 채널을 따라갑니다.</p>
              </div>
              <div className="hero-stat-card">
                <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Signal Mix</div>
                <strong>Menu, CTA, Topic Cluster, Technical SEO</strong>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">실무자가 의사결정에 바로 쓰는 데이터층으로 리포트를 구성합니다.</p>
              </div>
            </div>

            <div className="octa-illustration" aria-hidden="true">
              <div className="hero-dot d1" />
              <div className="hero-dot d2" />
              <div className="hero-dot d3" />
              <div className="octa-head">
                <div className="octa-eye left" />
                <div className="octa-eye right" />
              </div>
              <div className="octa-tentacle t1" />
              <div className="octa-tentacle t2" />
              <div className="octa-tentacle t3" />
              <div className="octa-tentacle t4" />
            </div>
          </div>
        </div>

        <div className="mt-8">
          <AnalysisForm />
        </div>
      </section>

      <section className="grid-cards">
        {featureCards.map((card) => (
          <article key={card.title} className="panel feature-card">
            <div className="feature-icon">{card.icon}</div>
            <h2 className="text-2xl font-semibold tracking-[-0.04em]">{card.title}</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{card.body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
