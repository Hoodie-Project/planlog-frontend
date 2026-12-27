import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 카카오 로그인과 로그인 상태가 도메인별로 나뉘므로 www 는 대표 주소로 모은다.
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host", value: "www.planlog.site" }], destination: "https://planlog.site/:path*", permanent: false }];
  },
};

export default nextConfig;

