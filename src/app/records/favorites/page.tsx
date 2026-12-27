"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Heart } from "lucide-react";
import type { BookmarkType } from "@/api/bookmarks";
import { FavoriteButton } from "@/components/bookmark/FavoriteButton";
import { MainShell } from "@/components/layout/MainShell";
import { formatDday } from "@/lib/date";
import { useAuthStore } from "@/store/auth-store";
import { useBookmarkStore } from "@/store/bookmark-store";

const filters: Array<{ type: BookmarkType | null; label: string }> = [
  { type: null, label: "전체" },
  { type: "FESTIVAL", label: "축제" },
  { type: "SPOT", label: "장소" },
];

export default function FavoritesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const items = useBookmarkStore((state) => state.items);
  const failed = useBookmarkStore((state) => state.failed);
  const load = useBookmarkStore((state) => state.load);
  const [filter, setFilter] = useState<BookmarkType | null>(null);

  useEffect(() => {
    if (accessToken) void load(accessToken);
  }, [accessToken, load]);

  const visible = (items ?? []).filter((item) => !filter || item.targetType === filter);

  return (
    <MainShell>
      <div className="mx-auto w-full max-w-[432px] px-4 pb-[112px] pt-[30px] md:pb-[60px] lg:px-0">
        <nav aria-label="현재 위치" className="flex items-center gap-1 text-[14px] tracking-[-0.35px]">
          <Link className="tap-target text-[#767676]" href="/records">나의 기록</Link><ChevronRight className="h-4 w-4 text-[#767676]" />
          <span className="font-semibold text-[#111111]">즐겨찾기</span>
        </nav>
        <h1 className="mt-6 text-[24px] font-bold tracking-[-0.6px] text-[#111111]">즐겨찾기</h1>
        <p className="mt-1 text-[14px] tracking-[-0.35px] text-[#505050]">하트를 누른 축제와 장소를 모아 보고, 축제는 D-Day로 알려드려요.</p>

        <div className="mt-5 flex gap-2">
          {filters.map((item) => <button key={item.label} aria-pressed={filter === item.type} className={`tap-target h-9 rounded-full border px-4 text-[14px] tracking-[-0.35px] ${filter === item.type ? "border-[#ff1f4c] bg-[#ffeaee] font-semibold text-[#f30031]" : "border-[#e5e5ec] text-[#505050]"}`} onClick={() => setFilter(item.type)} type="button">{item.label}</button>)}
        </div>

        {failed ? (
          <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center"><p className="text-[14px] text-[#767676]">즐겨찾기를 불러오지 못했어요.</p><button className="mt-3 h-10 rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold text-white" onClick={() => accessToken && void load(accessToken, true)} type="button">다시 시도</button></div>
        ) : !items ? <p className="mt-10 text-center text-[14px] text-[#767676]">불러오는 중이에요.</p> : null}

        {items && !visible.length ? (
          <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center">
            <Heart className="mx-auto h-8 w-8 text-[#d4d4d4]" strokeWidth={1.8} />
            <p className="mt-3 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">아직 즐겨찾기가 없어요.<br />축제나 코스 장소에서 하트를 눌러 보세요.</p>
            <Link className="mt-4 inline-flex h-10 items-center rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold text-white" href="/#festivals">축제 보러 가기</Link>
          </div>
        ) : null}

        <ul className="mt-5 space-y-3">
          {visible.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-[#f1f1f5] p-3 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
              <div className="flex h-[72px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f6f6f6] text-[12px] text-[#767676]">{item.image ? <img alt="" className="h-full w-full object-cover" src={item.image.replace(/^http:/, "https:")} /> : "사진 없음"}</div>
              <div className="min-w-0 flex-1">
                <div className="flex gap-1 text-[12px] font-semibold"><span className="rounded-full bg-[#f6f6f6] px-2 py-0.5 text-[#505050]">{item.targetType === "FESTIVAL" ? "축제" : item.targetType === "SPOT" ? "장소" : "코스"}</span>{item.dDayDate ? <span className="rounded-full bg-[#ffeaee] px-2 py-0.5 text-[#f30031]">{formatDday(item.dDayDate.slice(0, 10))}</span> : null}</div>
                <p className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-[1.4] tracking-[-0.35px] text-[#111111]">{item.title}</p>
              </div>
              <FavoriteButton image={item.image} targetId={item.targetId} targetType={item.targetType} title={item.title} />
            </li>
          ))}
        </ul>
      </div>
    </MainShell>
  );
}
