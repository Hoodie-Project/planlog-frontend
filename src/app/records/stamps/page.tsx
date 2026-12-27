"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import coffeeStampIcon from "@/asset/svgs/completed-stamp-coffee.svg";
import completedStampIcon from "@/asset/svgs/completed-stamp.svg";
import mountainStampIcon from "@/asset/svgs/completed-stamp-mountain.svg";
import natureStampIcon from "@/asset/svgs/completed-stamp-nature.svg";
import photoStampIcon from "@/asset/svgs/completed-stamp-photo.svg";
import { StampReviewModal } from "@/components/review/StampReviewModal";
import { MainShell } from "@/components/layout/MainShell";
import { listStamps, type StampDto } from "@/api/stamps";
import { listRecords } from "@/api/platform";
import { getStampReview } from "@/lib/stamp-review";
import { zoneOptions } from "@/lib/zones";
import { useAuthStore } from "@/store/auth-store";

const themes = ["바다", "산악", "자연", "문화", "포토"] as const;
type StampTheme = (typeof themes)[number];
type SortOrder = "latest" | "oldest";

const themeStyle: Record<StampTheme, { background: string; text: string; icon: string }> = {
  바다: { background: "#e8ecff", text: "#5874ff", icon: completedStampIcon.src },
  산악: { background: "#efdff7", text: "#c548ff", icon: mountainStampIcon.src },
  자연: { background: "#d5f0e3", text: "#58cf48", icon: natureStampIcon.src },
  문화: { background: "#fff0df", text: "#ffa448", icon: coffeeStampIcon.src },
  포토: { background: "#ffdfdf", text: "#ff5858", icon: photoStampIcon.src },
};

type StampItem = { id: string; theme: StampTheme; place: string; date: string; emotion: string; review: string };

const themeToZone: Record<StampTheme, StampDto["zone"]> = {
  바다: "SEA",
  산악: "SNOW",
  자연: "VALLEY",
  문화: "RETRO",
  포토: "PHOTO",
};

const themeLabel = (theme: StampTheme) => zoneOptions.find((option) => option.zone === themeToZone[theme])?.label ?? theme;

const zoneToTheme: Record<StampDto["zone"], StampTheme> = {
  SEA: "바다",
  SNOW: "산악",
  VALLEY: "자연",
  RETRO: "문화",
  PHOTO: "포토",
};

export default function CompletedStampsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const hydrated = useAuthStore((state) => state.hydrated);
  const [selectedTheme, setSelectedTheme] = useState<StampTheme>("바다");
  const [sortOrder, setSortOrder] = useState<SortOrder>("latest");
  const [sortOpen, setSortOpen] = useState(false);
  const [selectedStampId, setSelectedStampId] = useState<string | null>(null);
  const [apiStamps, setApiStamps] = useState<StampItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!hydrated || !accessToken) {
      setApiStamps(null);
      return;
    }

    let isActive = true;
    setLoadError(false);
    setApiStamps(null);
    Promise.all([
      listStamps(accessToken, { zone: themeToZone[selectedTheme], order: sortOrder === "latest" ? "desc" : "asc" }),
      listRecords(accessToken),
    ])
      .then(([items, records]) => isActive && setApiStamps(items.map((stamp) => {
        const stampReview = getStampReview(stamp, records);

        return {
        id: stamp.id,
        theme: zoneToTheme[stamp.zone],
        place: stamp.title,
        date: new Date(stamp.visitedAt).toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/\. /g, ".").replace(/\.$/, ""),
        emotion: stampReview.emotion,
        review: stampReview.review,
      };
      })))
      .catch(() => {
        if (isActive) setLoadError(true);
      });

    return () => {
      isActive = false;
    };
  }, [accessToken, hydrated, reloadKey, selectedTheme, sortOrder]);

  // 서버가 zone 필터와 정렬을 이미 적용해서 내려준다.
  const visibleStamps = apiStamps ?? [];
  const selectedStamp = visibleStamps.find((stamp) => stamp.id === selectedStampId) ?? null;
  const needsLogin = hydrated && !accessToken;
  const loading = hydrated && Boolean(accessToken) && apiStamps === null && !loadError;

  return <MainShell>
    <div className="mx-auto w-full max-w-[432px] px-4 pb-[112px] pt-[30px] lg:px-0">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[14px] leading-[1.4] tracking-[-0.35px]"><Link className="tap-target text-[#767676]" href="/records">나의 기록</Link><ChevronRight className="h-4 w-4 text-[#767676]" strokeWidth={1.8} /><span className="font-semibold text-[#111111]">완료한 스탬프</span></nav>
      <div className="mt-5"><h1 className="text-[24px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111111]">완료한 스탬프</h1><p className="mt-1 text-[14px] leading-[1.4] tracking-[-0.35px] text-[#505050]">여행에서 모은 나만의 스탬프를 종류 별로 모아 볼 수 있어요.</p></div>
      <section className="mt-9"><div className="flex items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{themes.map((theme) => <button key={theme} className={`tap-target h-8 rounded-full px-3 text-[12px] tracking-[-0.3px] ${theme === selectedTheme ? "border border-[#ff1f4c] bg-[#ffeaee] font-semibold text-[#ff1f4c]" : "bg-[#f6f6f6] text-[#111111]"}`} onClick={() => setSelectedTheme(theme)} type="button">{themeLabel(theme)}</button>)}</div><div className="relative"><button className="tap-target inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#f1f1f5] bg-white px-2 text-[12px] tracking-[-0.3px] text-[#111111] shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]" onClick={() => setSortOpen((open) => !open)} type="button">{sortOrder === "latest" ? "최신 순" : "오래된 순"}<ChevronDown className="h-[14px] w-[14px]" strokeWidth={1.8} /></button>{sortOpen ? <div className="absolute right-0 top-9 z-10 w-20 overflow-hidden rounded-md border border-[#f1f1f5] bg-white text-[12px] shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]"><button className="block w-full px-2 py-1.5 text-left hover:bg-[#f6f6f6]" onClick={() => { setSortOrder("latest"); setSortOpen(false); }} type="button">최신 순</button><button className="block w-full px-2 py-1.5 text-left hover:bg-[#f6f6f6]" onClick={() => { setSortOrder("oldest"); setSortOpen(false); }} type="button">오래된 순</button></div> : null}</div></div>
        {loading ? <p className="py-12 text-center text-[14px] leading-[1.4] tracking-[-0.35px] text-[#767676]">불러오는 중...</p> : null}
        {needsLogin ? <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center"><p className="text-[14px] leading-[1.5] tracking-[-0.35px] text-[#767676]">로그인하면 모은 스탬프를 확인할 수 있어요.</p></div> : null}
        {loadError ? <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center"><p className="text-[14px] leading-[1.5] tracking-[-0.35px] text-[#767676]">스탬프를 불러오지 못했어요.</p><button className="mt-3 inline-flex h-9 items-center rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold tracking-[-0.35px] text-white" onClick={() => setReloadKey((key) => key + 1)} type="button">다시 시도</button></div> : null}
        {!loading && !loadError && !needsLogin && visibleStamps.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center">
            <p className="text-[14px] leading-[1.5] tracking-[-0.35px] text-[#767676]">아직 {themeLabel(selectedTheme)} 스탬프가 없어요.<br />여행지에서 포토 스탬프를 찍어보세요.</p>
            <Link className="mt-3 inline-flex h-9 items-center rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold leading-[1.4] tracking-[-0.35px] text-white" href="/course/create?step=1">코스 만들기</Link>
          </div>
        ) : null}
        <div className="mt-5 grid grid-cols-3 gap-[6px]">{visibleStamps.map((stamp) => { const style = themeStyle[stamp.theme]; return <button key={stamp.id} className="overflow-hidden rounded-lg bg-white text-left shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]" onClick={() => setSelectedStampId(stamp.id)} type="button"><div className="flex h-[84px] items-center justify-center" style={{ backgroundColor: style.background }}><img alt="" aria-hidden="true" className="h-[72px] w-[72px] object-contain" src={style.icon} /></div><div className="px-[11px] py-[10px] text-center"><p className="truncate text-[14px] font-semibold leading-[1.4] tracking-[-0.35px] text-[#111111]">{stamp.place}</p><p className="mt-[2px] text-[12px] leading-[1.4] tracking-[-0.3px] text-[#111111]">{stamp.date}</p><span className="mt-[2px] inline-flex h-6 items-center rounded-full bg-[#f6f6f6] px-2 text-[12px] font-semibold tracking-[-0.3px]" style={{ color: style.text }}>완료</span></div></button>; })}</div>
      </section>
    </div>
    {selectedStamp ? <StampReviewModal emotion={selectedStamp.emotion} mode="read" onClose={() => setSelectedStampId(null)} review={selectedStamp.review} /> : null}
  </MainShell>;
}
