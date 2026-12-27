"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[100svh] flex-col items-center justify-center bg-white px-6 text-center">
      <h1 className="text-[20px] font-bold tracking-[-0.5px] text-[#111111]">화면을 표시하지 못했어요</h1>
      <p className="mt-2 text-[15px] tracking-[-0.35px] text-[#505050]">잠시 후 다시 시도해 주세요.</p>
      <div className="mt-6 flex gap-2">
        {/* 상태가 깨진 화면에서 벗어나야 하므로 클라이언트 이동 대신 새로 불러온다. */}
        <button className="h-12 rounded-2xl border border-[#e5e5ec] px-6 text-[15px] font-semibold text-[#111111]" onClick={() => window.location.assign("/")} type="button">홈으로</button>
        <button className="h-12 rounded-2xl bg-[#ff1f4c] px-6 text-[15px] font-semibold text-white" onClick={reset} type="button">다시 시도</button>
      </div>
    </main>
  );
}
