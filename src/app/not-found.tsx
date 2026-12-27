import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[100svh] flex-col items-center justify-center bg-white px-6 text-center">
      <h1 className="text-[20px] font-bold tracking-[-0.5px] text-[#111111]">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-[15px] tracking-[-0.35px] text-[#505050]">주소가 바뀌었거나 없는 페이지예요.</p>
      <div className="mt-6 flex gap-2">
        <Link className="flex h-12 items-center rounded-2xl border border-[#e5e5ec] px-6 text-[15px] font-semibold text-[#111111]" href="/">홈으로</Link>
        <Link className="flex h-12 items-center rounded-2xl bg-[#ff1f4c] px-6 text-[15px] font-semibold text-white" href="/course/create?step=1">코스 만들기</Link>
      </div>
    </main>
  );
}
