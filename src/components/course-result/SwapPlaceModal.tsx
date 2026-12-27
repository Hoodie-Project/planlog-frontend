"use client";

import { useEffect, useState } from "react";
import { MapPin, PawPrint, X } from "lucide-react";
import { listReplacements, type PlaceDto } from "@/api/platform";
import type { CourseDto } from "@/types/course";

const SEARCH_RADIUS: Record<CourseDto["transport"], number> = { WALK: 3000, KTX: 6000, CAR: 15000 };
const WIDE_RADIUS = 20000;

export type SwapTarget = { contentId: string; name: string; type: "SPOT" | "MEAL"; mapX: string; mapY: string };

function formatDistance(value?: string | number) {
  const meters = Number(value);
  if (!Number.isFinite(meters)) return "";
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)}m` : `${(meters / 1000).toFixed(1)}km`;
}

/** 코스의 한 장소를 주변의 다른 관광지·식당으로 바꾼다 */
export function SwapPlaceModal({ course, target, willSave, pendingId, error, onClose, onSelect }: { course: CourseDto; target: SwapTarget; willSave: boolean; pendingId: string | null; error: string | null; onClose: () => void; onSelect: (place: PlaceDto) => void }) {
  const [places, setPlaces] = useState<PlaceDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const nounObject = target.type === "MEAL" ? "식당을" : "장소를";

  useEffect(() => {
    let active = true;
    const query = {
      mapX: target.mapX,
      mapY: target.mapY,
      zone: course.zone,
      type: target.type,
      style: course.style,
      excludeContentIds: course.days.flatMap((day) => day.items.map((item) => item.contentId)).join(","),
    };
    setPlaces(null);
    setFailed(false);
    listReplacements({ ...query, radius: SEARCH_RADIUS[course.transport] })
      // 가까이에 고를 곳이 거의 없으면 넓혀서 다시 찾는다.
      .then((found) => (found.length >= 3 ? found : listReplacements({ ...query, radius: WIDE_RADIUS })))
      .then((found) => active && setPlaces(found))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [course, target]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pendingId) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, pendingId]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/20 backdrop-blur-sm md:items-center md:px-4" onClick={() => !pendingId && onClose()}>
      <section aria-labelledby="swap-place-title" aria-modal="true" className="flex max-h-[80svh] w-full max-w-[480px] flex-col rounded-t-[28px] bg-white shadow-xl md:rounded-2xl" onClick={(event) => event.stopPropagation()} role="dialog">
        <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-6">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]" id="swap-place-title">다른 {target.type === "MEAL" ? "식당으로" : "장소로"} 바꾸기</h2>
            <p className="mt-1 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">{target.name}에서 가까운 {target.type === "MEAL" ? "식당이에요" : "장소예요"}.{willSave ? " 바꾸면 코스도 함께 저장돼요." : ""}</p>
          </div>
          <button aria-label="닫기" className="tap-target text-[#111111]" disabled={Boolean(pendingId)} onClick={onClose} type="button"><X className="h-6 w-6" strokeWidth={1.9} /></button>
        </div>
        {error ? <p className="px-6 pb-3 text-[14px] text-[#f30031]" role="alert">{error}</p> : null}
        <div className="min-h-[200px] flex-1 overflow-y-auto border-t border-[#f1f1f5] px-6 py-4">
          {failed ? <p className="py-12 text-center text-[14px] text-[#767676]" role="alert">주변 {nounObject} 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p> : null}
          {!failed && places === null ? <p className="py-12 text-center text-[14px] text-[#767676]" role="status">주변 {nounObject} 찾고 있어요...</p> : null}
          {places?.length === 0 ? <p className="py-12 text-center text-[14px] text-[#767676]">주변에 바꿀 만한 {nounObject} 찾지 못했어요.</p> : null}
          {places?.length ? (
            <ul className="space-y-3">
              {places.map((place) => (
                <li key={place.contentId} className="flex items-center gap-3 rounded-2xl border border-[#f1f1f5] p-3 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
                  <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f5f5f5] text-center text-[11px] text-[#767676]">{place.image ? <img alt="" className="h-full w-full object-cover" loading="lazy" src={place.image} /> : "사진 준비 중"}</div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-semibold leading-[1.4] tracking-[-0.35px] text-[#111111]">{place.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#505050]"><MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="shrink-0 font-semibold text-[#ff1f4c]">{formatDistance(place.dist)}</span><span className="truncate">{place.address?.replace("강원특별자치도 ", "")}</span></p>
                    {place.petAllowed ? <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#f5f5f5] px-2 py-0.5 text-[12px] text-[#505050]"><PawPrint aria-hidden="true" className="h-3 w-3" />동반 가능</p> : null}
                  </div>
                  <button aria-label={`${place.title}(으)로 바꾸기`} className="tap-target h-9 shrink-0 rounded-full border border-[#ff1f4c] px-4 text-[14px] font-semibold text-[#ff1f4c] disabled:opacity-50" disabled={Boolean(pendingId)} onClick={() => onSelect(place)} type="button">{pendingId === place.contentId ? "변경 중" : "선택"}</button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    </div>
  );
}
