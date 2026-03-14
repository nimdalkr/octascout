import type { Metadata } from "next";
import Link from "next/link";

import "./globals.css";

export const metadata: Metadata = {
  title: "OctaScout",
  description: "기업 홈페이지, 쇼핑몰, SaaS 사이트를 위한 경쟁사 분석 도구."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        <div className="shell px-4 py-6 md:px-6">
          <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--panel)] text-lg font-semibold">
                O
              </div>
              <div>
                <div className="text-lg font-semibold">OctaScout</div>
                <div className="text-sm text-[var(--muted)]">구조화된 경쟁사 분석</div>
              </div>
            </Link>
            <nav className="flex flex-wrap items-center gap-3 text-sm text-[var(--muted)]">
              <Link href="/analyze" className="rounded-full px-3 py-2 hover:bg-white/50">
                분석하기
              </Link>
              <Link href="/reports" className="rounded-full px-3 py-2 hover:bg-white/50">
                리포트
              </Link>
            </nav>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
