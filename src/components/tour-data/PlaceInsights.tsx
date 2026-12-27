"use client";

import { useEffect, useState } from "react";
import { PawPrint } from "lucide-react";
import { getPetSpotInfo, getSpotCongestion, listRelatedSpots, type PetInfoDto, type RelatedSpotDto, type SpotCongestionDto } from "@/api/platform";
import { CongestionBars } from "@/components/tour-data/CongestionBars";
import { getTodayString } from "@/lib/date";
import type { CourseZone } from "@/types/course";

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

function describeDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const weekday = weekdays[new Date(year, month - 1, day).getDay()];
  return { label: `${day}일`, name: `${month}월 ${day}일(${weekday})` };
}

/** 방문일을 가운데에 두고 7일을 고른다. 예측 범위 밖이면 오늘부터 7일. */
function pickWindow(days: SpotCongestionDto["days"], visitDate?: string) {
  const today = getTodayString();
  const upcoming = days.filter((day) => day.date >= today);
  const index = visitDate ? upcoming.findIndex((day) => day.date === visitDate) : -1;
  const start = index < 0 ? 0 : Math.max(0, Math.min(index - 3, upcoming.length - 7));
  return { bars: upcoming.slice(start, start + 7), inRange: index >= 0 };
}

/** 한국관광공사 데이터로 보는 장소 정보: 날짜별 집중률 예측, 함께 찾는 관광지, 반려동물 동반 조건 */
export function PlaceInsights({ contentId, title, zone, visitDate }: { contentId: string; title: string; zone: CourseZone; visitDate?: string }) {
  const [congestion, setCongestion] = useState<SpotCongestionDto | null>(null);
  const [related, setRelated] = useState<RelatedSpotDto | null>(null);
  const [petInfo, setPetInfo] = useState<PetInfoDto | null>(null);

  useEffect(() => {
    let active = true;
    setCongestion(null);
    setRelated(null);
    setPetInfo(null);
    // 부가 정보라 하나가 실패해도 나머지는 보여준다. 데이터가 없는 항목은 숨긴다.
    void getSpotCongestion(zone, title).then((data) => active && setCongestion(data.matched ? data : null)).catch(() => undefined);
    void listRelatedSpots({ zone, keyword: title, limit: 1 }).then((data) => active && setRelated(data[0] ?? null)).catch(() => undefined);
    void getPetSpotInfo(contentId).then((data) => active && setPetInfo(data)).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [contentId, title, zone]);

  const { bars, inRange } = pickWindow(congestion?.days ?? [], visitDate);
  const petType = petInfo?.acmpyTypeCd?.trim();
  const petNote = petInfo?.acmpyNeedMtr?.trim() || petInfo?.etcAcmpyInfo?.trim();
  if (!bars.length && !related && !petType) return null;

  return (
    <div className="mt-4 space-y-5 rounded-xl border border-[#e5e5ec] px-4 py-4">
      {bars.length ? (
        <section>
          <h3 className="mb-2 text-[15px] font-bold tracking-[-0.35px] text-[#111111]">{inRange ? "방문일 전후 혼잡도 예측" : "이번 주 혼잡도 예측"}</h3>
          <CongestionBars bars={bars.map((day) => ({ key: day.date, value: day.rate, level: day.level, ...describeDate(day.date) }))} highlightKey={inRange ? visitDate : bars[0].date} />
        </section>
      ) : null}
      {related ? (
        <section>
          <h3 className="text-[15px] font-bold tracking-[-0.35px] text-[#111111]">함께 많이 찾는 곳</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {related.related.slice(0, 5).map((item) => <li key={item.name} className="rounded-full bg-[#f6f6f6] px-3 py-1.5 text-[13px] leading-[1.4] tracking-[-0.3px] text-[#111111]">{item.name.replaceAll("/", " ")}</li>)}
          </ul>
        </section>
      ) : null}
      {petType ? (
        <section>
          <h3 className="flex items-center gap-1 text-[15px] font-bold tracking-[-0.35px] text-[#111111]"><PawPrint className="h-4 w-4 text-[#ff1f4c]" />반려동물 {petType}</h3>
          {petNote ? <p className="mt-1 whitespace-pre-line text-[13px] leading-[1.5] tracking-[-0.3px] text-[#505050]">{petNote}</p> : null}
        </section>
      ) : null}
      <p className="text-[12px] leading-[1.4] tracking-[-0.3px] text-[#767676]">한국관광공사 관광빅데이터 기준</p>
    </div>
  );
}
