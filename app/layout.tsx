import type { Metadata } from "next";
import { Space_Grotesk, Noto_Sans_KR } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import profileImage from "@/img/profile.jpg";

import "./globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display"
});

const body = Noto_Sans_KR({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "700", "800"]
});

export const metadata: Metadata = {
  title: "OctaScout",
  description: "홈페이지 URL 하나로 사이트 구조, 전환, SEO를 읽어내는 경쟁사 분석 도구."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={`${display.variable} ${body.variable}`}>
        <div className="app-shell">
          <div className="shell px-4 py-6 md:px-6">
            <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <Link href="/" className="brand-lockup">
                <div className="brand-avatar">
                  <Image src={profileImage} alt="OctaScout profile" fill sizes="52px" className="brand-avatar-image" priority />
                </div>
                <div>
                  <div className="text-xl font-semibold tracking-[-0.04em]">OctaScout</div>
                  <div className="brand-kicker">Blue-depth competitor intelligence</div>
                </div>
              </Link>

              <nav className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
                <Link href="/" className="nav-link">
                  홈
                </Link>
                <Link href="/analyze" className="nav-link">
                  분석하기
                </Link>
                <Link href="/reports" className="nav-link">
                  리포트
                </Link>
              </nav>
            </header>

            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
