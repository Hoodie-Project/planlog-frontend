import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";

export const metadata: Metadata = {
  metadataBase: new URL("https://planlog.site"),
  title: "PLANLOG",
  description: "감성 기반 강원도 하루 여행 플래너",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "PLANLOG",
    title: "PLANLOG | 감성으로 고르는 강원도 혼행 코스",
    description: "한국관광공사 데이터로 나에게 맞는 강원도 여행 코스를 만들고 기록해 보세요.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
