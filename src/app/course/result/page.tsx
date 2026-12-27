"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, BadgeCheck, Bookmark, ChevronDown, ChevronLeft, Home, MessageCircleMore, Plus, RefreshCw, Repeat2, X } from "lucide-react";
import { FavoriteButton } from "@/components/bookmark/FavoriteButton";
import { SwapPlaceModal, type SwapTarget } from "@/components/course-result/SwapPlaceModal";
import { CourseMapLayout } from "@/components/course-result/CourseMapLayout";
import { MainShell } from "@/components/layout/MainShell";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Button } from "@/components/ui/Button";
import { ApiError } from "@/api/client";
import { generateCourse } from "@/api/courses/generate";
import { completeSavedCourse, createSavedCourse, getSavedCourse, replaceSavedCourseItem, startSavedCourse } from "@/api/saved-courses";
import { createStamp, getStampEligibility, listStamps, type StampEligibilityDto } from "@/api/stamps";
import { createRecord, getSpot, getSpotImages, type PlaceDto } from "@/api/platform";
import { StampReviewModal } from "@/components/review/StampReviewModal";
import { PlaceInsights } from "@/components/tour-data/PlaceInsights";
import { getCongestionMeta } from "@/lib/congestion";
import { getTodayString } from "@/lib/date";
import type { SavedCourseDto } from "@/types/course";
import { useAuthStore } from "@/store/auth-store";
import { useCourseStore } from "@/store/course-store";
import { formatMetersToKm, formatMinutes, toRegenerateRequest } from "@/lib/course-create";

type CourseMapPlace = {
  id: number;
  day: number;
  order: number;
  type: import("@/types/course").CourseItemType;
  date?: string;
  name: string;
  time: string;
  tags: readonly string[];
  address: string;
  status: string;
  hours: string;
  congestion: string;
  congestionTone: string;
  image: string;
  travelMinutesFromPrev?: number;
  contentId: string;
  zone: NonNullable<import("@/types/course").CourseItemDto["zone"]>;
  /** 장소를 고른 감성존. 지역별 관광 데이터 조회에 쓴다(zone 은 장소 이름으로 추정한 값). */
  courseZone: import("@/types/course").CourseZone;
  lat?: number;
  lng?: number;
};

const toNumber = (value?: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

function getCourseDayDate(day: number, date?: string, travelDate?: string) {
  if (date) return date;
  if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) return undefined;

  const [year, month, dayOfMonth] = travelDate.split("-").map(Number);
  const computed = new Date(year, month - 1, dayOfMonth + day - 1);
  return `${computed.getFullYear()}-${String(computed.getMonth() + 1).padStart(2, "0")}-${String(computed.getDate()).padStart(2, "0")}`;
}

const fallbackMapCenter = { lat: 37.7519, lng: 128.8761 };
type SaveStatus = "idle" | "saving" | "saved" | "error";

function courseMarkerHtml(id: number, selected: boolean, hasSelection: boolean) {
  const size = selected ? 48 : 36;
  const color = hasSelection && !selected ? "#ff96ab" : "#ff1f4c";

  return `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;font-weight:700;font-size:${selected ? 22 : 20}px;line-height:1;box-shadow:0 8px 20px rgba(255,31,76,.28)">${id}</span>`;
}

export default function CourseResultPage() {
  const router = useRouter();
  const generatedCourse = useCourseStore((state) => state.generatedCourse);
  const accessToken = useAuthStore((state) => state.accessToken);
  const openLoginModal = useAuthStore((state) => state.openLoginModal);
  const setGeneratedCourse = useCourseStore((state) => state.setGeneratedCourse);
  const activeSavedCourseId = useCourseStore((state) => state.activeSavedCourseId);
  const setActiveSavedCourseId = useCourseStore((state) => state.setActiveSavedCourseId);
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [completing, setCompleting] = useState(false);
  const completedRecordRef = useRef<string | null>(null);
  const [savedCourse, setSavedCourse] = useState<SavedCourseDto | null>(null);
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const lastRequest = useCourseStore((state) => state.lastRequest);
  const [swapTarget, setSwapTarget] = useState<(SwapTarget & { day: number; order: number }) | null>(null);
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stampEligibility, setStampEligibility] = useState<StampEligibilityDto | null>(null);
  const [location, setLocation] = useState<{ mapX: string; mapY: string } | null>(null);
  const [stampPending, setStampPending] = useState(false);
  const [stampedContentIds, setStampedContentIds] = useState<Set<string>>(new Set());
  const [stampReview, setStampReview] = useState<{ place: CourseMapPlace; stampId?: string } | null>(null);
  const [stampReviewSaving, setStampReviewSaving] = useState(false);
  const [selectedSpotDetail, setSelectedSpotDetail] = useState<PlaceDto | null>(null);
  const [selectedSpotImages, setSelectedSpotImages] = useState<string[]>([]);

  // 저장하지 않은 코스를 뒤로가기로 잃지 않도록 한 번만 확인한다.
  // 저장된 코스이거나 확인 창이 떠 있을 때 다시 뒤로 가면 그대로 이동한다.
  const needsLeaveConfirm = Boolean(generatedCourse) && !savedCourse && !activeSavedCourseId;
  useEffect(() => {
    if (!needsLeaveConfirm) return;
    const pushGuard = () => window.history.pushState({ ...window.history.state, planlogCourseResultGuard: true }, "", window.location.href);
    if (!window.history.state?.planlogCourseResultGuard) pushGuard();

    const handlePopState = () => setLeaveOpen(true);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [needsLeaveConfirm]);

  const cancelLeave = () => {
    window.history.pushState({ ...window.history.state, planlogCourseResultGuard: true }, "", window.location.href);
    setLeaveOpen(false);
  };

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const places = useMemo<CourseMapPlace[]>(() => {
    const items = generatedCourse?.days.flatMap((day) => day.items.map((item) => ({ day, item }))) ?? [];

    return items.map(({ day, item }, index) => ({
      id: index + 1,
      day: day.day,
      order: item.order,
      type: item.type,
      date: getCourseDayDate(day.day, day.date, generatedCourse?.congestion?.date ?? savedCourse?.travelDate ?? undefined),
      contentId: item.contentId,
      zone: item.zone ?? generatedCourse?.zone ?? "SEA",
      courseZone: generatedCourse?.zone ?? "SEA",
      name: item.title,
      time: item.arriveTime,
      tags: [`#${generatedCourse?.zoneLabel ?? "추천"}`, `#${item.type === "MEAL" ? "식사" : item.type === "STAY" ? "숙소" : "추천 장소"}`],
      address: item.address ?? "주소 정보가 준비 중입니다.",
      status: "추천 장소",
      hours: item.type === "STAY" ? "숙박" : `예상 체류 ${item.stayMinutes}분`,
      congestion: getCongestionMeta(generatedCourse?.congestion?.level).label,
      congestionTone: getCongestionMeta(generatedCourse?.congestion?.level).className,
      image: item.image ?? "",
      travelMinutesFromPrev: item.travelMinutesFromPrev,
      lat: toNumber(item.mapY),
      lng: toNumber(item.mapX),
    }));
  }, [generatedCourse, savedCourse?.travelDate]);

  const mappablePlaces = places.filter((place): place is CourseMapPlace & { lat: number; lng: number } => place.lat !== undefined && place.lng !== undefined);
  const hasSelectedPlace = selectedPlaceId !== null;
  const mapData = mappablePlaces.length
    ? {
        center: { lat: mappablePlaces[0].lat, lng: mappablePlaces[0].lng },
        markers: mappablePlaces.map(({ id, lat, lng }) => ({
          id,
          lat,
          lng,
          html: courseMarkerHtml(id, selectedPlaceId === id, hasSelectedPlace),
          anchor: selectedPlaceId === id ? 24 : 18,
        })),
        path: mappablePlaces.map(({ lat, lng }) => ({ lat, lng })),
      }
    : { center: fallbackMapCenter, markers: [], path: [] };
  const selectedPlace = places.find((place) => place.id === selectedPlaceId) ?? null;
  const selectedPlacePosition = selectedPlace?.lat !== undefined && selectedPlace.lng !== undefined
    ? { lat: selectedPlace.lat, lng: selectedPlace.lng }
    : null;
  const mainActionLabel = savedCourse?.status === "IN_PROGRESS" ? "코스 종료하기" : savedCourse?.status === "COMPLETED" ? "여행 기록 보기" : "코스 시작하기";
  const hasStay = Boolean(generatedCourse?.days.some((day) => day.items.some((item) => item.type === "STAY")));
  const courseTitle = generatedCourse ? `${generatedCourse.zoneLabel} 추천 코스` : "추천 코스";
  const { label: congestionLabel, className: congestionColor } = getCongestionMeta(generatedCourse?.congestion?.level);
  // 뚜벅이도 하루의 첫 장소까지 3km가 넘으면 대중교통으로 계산된다.
  const startsByBus = generatedCourse?.transport === "WALK" && generatedCourse.days.some((day) => day.items.some((item) => item.distanceFromPrev > 3000));
  const transportLabel = startsByBus ? "버스·도보" : generatedCourse?.transport === "WALK" ? "도보" : generatedCourse?.transport === "KTX" ? "KTX" : "자동차";

  useEffect(() => {
    if (!accessToken || !activeSavedCourseId) return;
    let active = true;
    setIsRestoring(true);
    getSavedCourse(accessToken, activeSavedCourseId)
      .then((course) => {
        if (!active) return;
        setSavedCourse(course);
        setGeneratedCourse(course.payload);
        // setGeneratedCourse 가 선택을 비우므로 되돌린다. 비워 두면 새로고침 후 저장되지 않은 코스로 보인다.
        setActiveSavedCourseId(course.id);
      })
      .catch((error: unknown) => {
        if (!active) return;
        // 삭제된 코스만 선택을 해제한다. 일시적인 오류면 다시 들어왔을 때 복원할 수 있게 둔다.
        if (error instanceof ApiError && error.status === 404) setActiveSavedCourseId(null);
        setNotice("저장한 코스를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });
    return () => {
      active = false;
      setIsRestoring(false);
    };
  }, [accessToken, activeSavedCourseId, setActiveSavedCourseId, setGeneratedCourse]);

  useEffect(() => {
    if (!accessToken || !selectedPlace) return;
    getStampEligibility(accessToken, selectedPlace.contentId, location ?? undefined).then(setStampEligibility).catch(() => setStampEligibility(null));
  }, [accessToken, selectedPlace, location]);

  useEffect(() => {
    if (!selectedPlace) {
      setSelectedSpotDetail(null);
      setSelectedSpotImages([]);
      return;
    }

    let active = true;
    getSpot(selectedPlace.contentId)
      .then((detail) => {
        if (active) setSelectedSpotDetail(detail);
      })
      .catch(() => {
        if (active) setSelectedSpotDetail(null);
      });
    getSpotImages(selectedPlace.contentId)
      .then((images) => {
        if (active) setSelectedSpotImages(images.filter(Boolean));
      })
      .catch(() => {
        if (active) setSelectedSpotImages([]);
      });

    return () => {
      active = false;
    };
  }, [selectedPlace]);

  useEffect(() => {
    if (!accessToken) {
      setStampedContentIds(new Set());
      return;
    }

    listStamps(accessToken).then((stamps) => setStampedContentIds(new Set(stamps.map((stamp) => stamp.contentId)))).catch(() => setStampedContentIds(new Set()));
  }, [accessToken]);

  const ensureSavedCourse = async () => {
    if (!generatedCourse || !accessToken) throw new Error("로그인이 필요합니다.");
    if (savedCourse) return savedCourse;
    const created = await createSavedCourse(accessToken, generatedCourse);
    setSavedCourse(created);
    return created;
  };

  const handleSaveCourse = async () => {
    if (!generatedCourse) return;
    if (!accessToken) {
      openLoginModal("protected-route");
      return;
    }

    setSaveStatus("saving");
    setNotice(null);
    try {
      const course = await ensureSavedCourse();
      setActiveSavedCourseId(course.id);
      setSaveStatus("saved");
    } catch (error) {
      setSaveStatus("error");
      setNotice(error instanceof ApiError ? error.message : "코스 저장에 실패했습니다.");
    }
  };

  const handleRegenerate = async () => {
    if (!generatedCourse || regenerating) return;
    setRegenerating(true);
    setNotice(null);
    try {
      const course = await generateCourse(toRegenerateRequest(generatedCourse, lastRequest));
      if (course.days.every((day) => day.items.length === 0)) throw new Error("다른 코스를 찾지 못했어요. 조건을 바꿔 보세요.");
      setSavedCourse(null);
      setSaveStatus("idle");
      setSelectedPlaceId(null);
      setGeneratedCourse(course);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "코스를 다시 만들지 못했어요.");
    } finally {
      setRegenerating(false);
      setRefreshOpen(false);
    }
  };

  // 완료한 코스와 이미 스탬프를 받은 장소는 여행 기록이므로 바꾸지 않는다. 숙소는 추천 숙소에서 바꾼다.
  const canSwapPlace = Boolean(selectedPlace)
    && selectedPlace?.type !== "STAY"
    && selectedPlace?.lat !== undefined
    && selectedPlace.lng !== undefined
    && savedCourse?.status !== "COMPLETED"
    && !stampedContentIds.has(selectedPlace.contentId);

  const openSwap = () => {
    if (!accessToken) return openLoginModal("protected-route");
    if (!selectedPlace || selectedPlace.type === "STAY" || !canSwapPlace) return;
    setSwapError(null);
    setSwapTarget({
      contentId: selectedPlace.contentId,
      name: selectedPlace.name,
      type: selectedPlace.type,
      day: selectedPlace.day,
      order: selectedPlace.order,
      mapX: String(selectedPlace.lng),
      mapY: String(selectedPlace.lat),
    });
  };

  const handleSwapPlace = async (place: PlaceDto) => {
    if (!accessToken || !swapTarget || !generatedCourse || swappingId || !place.mapX || !place.mapY) return;
    setSwappingId(place.contentId);
    setSwapError(null);
    try {
      const course = await ensureSavedCourse();
      const updated = await replaceSavedCourseItem(accessToken, course.id, {
        day: swapTarget.day,
        order: swapTarget.order,
        contentId: place.contentId,
        title: place.title,
        mapX: place.mapX,
        mapY: place.mapY,
        address: place.address ?? undefined,
        image: place.image ?? undefined,
        zone: generatedCourse.zone,
      });
      setSavedCourse(updated);
      setGeneratedCourse(updated.payload);
      setActiveSavedCourseId(updated.id);
      setSaveStatus("saved");
      setSwapTarget(null);
      setNotice(`${swapTarget.name} 대신 ${place.title}, 이동 시간도 다시 계산했어요.`);
    } catch (error) {
      setSwapError(error instanceof Error ? error.message : "장소를 바꾸지 못했어요.");
    } finally {
      setSwappingId(null);
    }
  };

  const handleMainAction = () => {
    if (savedCourse?.status === "COMPLETED") router.push("/records");
    else if (savedCourse?.status === "IN_PROGRESS") setReviewOpen(true);
    else void handleStartCourse();
  };

  const handleStartCourse = async () => {
    if (!accessToken) return openLoginModal("protected-route");
    try {
      setSaveStatus("saving");
      setNotice(null);
      const course = await ensureSavedCourse();
      const startedCourse = await startSavedCourse(accessToken, course.id);
      setSavedCourse(startedCourse);
      setActiveSavedCourseId(startedCourse.id);
      setSaveStatus("saved");
    } catch (error) {
      setSaveStatus("error");
      setNotice(error instanceof Error ? error.message : "코스를 시작하지 못했어요.");
    }
  };

  const handleCompleteCourse = async ({ emotion, review }: { emotion: string; review: string }) => {
    if (!accessToken) return openLoginModal("protected-route");
    if (completing) return;
    try {
      setCompleting(true);
      const course = await ensureSavedCourse();
      // 기록은 저장됐는데 완료 처리만 실패한 경우, 다시 시도할 때 기록이 중복되지 않게 한다.
      if (completedRecordRef.current !== course.id) await createRecord(accessToken, {
        title: `${course.title} 여행 기록`,
        travelDate: course.travelDate ?? getTodayString(),
        location: course.payload.zoneLabel,
        zone: course.zone,
        note: review,
        mood: emotion,
        image: null,
        tags: [course.title, course.payload.zoneLabel],
        savedCourseId: course.id,
      });
      completedRecordRef.current = course.id;
      const completedCourse = await completeSavedCourse(accessToken, course.id);
      setSavedCourse(completedCourse);
      setActiveSavedCourseId(completedCourse.id);
      setReviewOpen(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "코스를 종료하지 못했어요.");
    } finally {
      setCompleting(false);
    }
  };

  const requestLocation = () => {
    const showFailure = () => setNotice("현재 위치를 확인하지 못했어요. 브라우저의 위치 권한을 확인해 주세요.");
    if (!navigator.geolocation) return showFailure();
    navigator.geolocation.getCurrentPosition((position) => setLocation({ mapX: String(position.coords.longitude), mapY: String(position.coords.latitude) }), () => {
      setLocation(null);
      showFailure();
    }, { enableHighAccuracy: true, timeout: 10000 });
  };

  const handleReceiveStamp = async () => {
    if (!accessToken || !selectedPlace || !stampEligibility || !["ELIGIBLE", "REVIEWER"].includes(stampEligibility.state)) return;
    setNotice(null);
    setStampReview({ place: selectedPlace });
  };

  const handleSaveStampReview = async ({ emotion, review }: { emotion: string; review: string }) => {
    if (!accessToken || !stampReview || stampReviewSaving) return;

    try {
      setStampReviewSaving(true);
      const stampId = stampReview.stampId ?? (await createStamp(accessToken, {
        zone: stampReview.place.zone,
        contentId: stampReview.place.contentId,
        title: stampReview.place.name,
        image: stampReview.place.image || undefined,
        curMapX: location?.mapX,
        curMapY: location?.mapY,
      })).id;
      setStampReview((current) => current ? { ...current, stampId } : current);
      await createRecord(accessToken, {
        title: `${stampReview.place.name} 방문 기록`,
        travelDate: getTodayString(),
        location: stampReview.place.address,
        zone: stampReview.place.zone,
        note: review,
        mood: emotion,
        image: stampReview.place.image || null,
        // savedCourseId 를 넘기면 백엔드가 코스 전체를 완료로 처리한다. 장소 후기는 스탬프에만 연결한다.
        tags: [stampReview.place.name, generatedCourse?.zoneLabel ?? "여행"],
        stampIds: [stampId],
      });
      setStampedContentIds((ids) => new Set(ids).add(stampReview.place.contentId));
      setStampEligibility(await getStampEligibility(accessToken, stampReview.place.contentId, location ?? undefined));
      setStampReview(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "장소 리뷰를 저장하지 못했어요.");
    } finally {
      setStampReviewSaving(false);
    }
  };

  if (isRestoring && !savedCourse) {
    return <MainShell><p className="py-[160px] text-center text-[15px] text-[#767676]" role="status">코스를 불러오는 중이에요.</p></MainShell>;
  }

  if (!generatedCourse || places.length === 0) {
    return <CourseResultEmptyState hasEmptyGeneratedCourse={Boolean(generatedCourse)} />;
  }

  return (
    <>
    <CourseMapLayout
      center={mapData.center}
      fitBounds
      focus={selectedPlacePosition}
      markers={mapData.markers}
      mobilePanelExpandWhenRendered={Boolean(selectedPlace)}
      path={mapData.path}
      onMarkerClick={setSelectedPlaceId}
      mapOverlay={selectedPlace ? <PlaceOverlay onSwap={canSwapPlace ? openSwap : undefined} eligibility={stampEligibility} onReceiveStamp={handleReceiveStamp} onRequestLocation={requestLocation} place={selectedPlace} stampPending={stampPending} onClose={() => setSelectedPlaceId(null)} /> : null}
      mobilePanel={selectedPlace ? (
        <MobilePlacePanel
          detail={selectedSpotDetail}
          eligibility={stampEligibility}
          images={selectedSpotImages}
          onClose={() => setSelectedPlaceId(null)}
          onReceiveStamp={handleReceiveStamp}
          onRequestLocation={requestLocation}
          onSwap={canSwapPlace ? openSwap : undefined}
          place={selectedPlace}
          stampPending={stampPending}
        />
      ) : undefined}
      mobileExpandedPanel={<div className="flex min-h-full flex-col px-8 pb-4 pt-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[28px] font-bold tracking-[-0.7px] text-[#111111]">{courseTitle}</h2>
              <div className="mt-6 space-y-3 text-[18px] text-[#111]">
                <p>혼잡도: <span className={`font-semibold ${congestionColor}`}>{congestionLabel}</span></p>
                <p>이동거리({transportLabel}): {formatMetersToKm(generatedCourse.totalDistance)}</p>
                <p>총 이동시간: {formatMinutes(generatedCourse.totalTravelMinutes)}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-4"><button aria-label={savedCourse ? "코스 저장 완료" : "코스 저장"} className="tap-target" disabled={saveStatus === "saving" || Boolean(savedCourse)} onClick={handleSaveCourse} type="button"><Bookmark className={`h-8 w-8 text-[#ff1f4c] ${savedCourse ? "fill-[#ff1f4c]" : ""}`} /></button><button aria-label="다시 추천받기" className="tap-target" onClick={() => setRefreshOpen(true)} type="button"><RefreshCw className="h-8 w-8" /></button></div>
          </div>
          <div className="mt-6 space-y-6 border-t border-[#e5e5ec] pt-5">
            {places.map((item, index) => {
              const stamped = stampedContentIds.has(item.contentId);
              const isNewDay = generatedCourse.days.length > 1 && (index === 0 || places[index - 1]?.day !== item.day);

              return (
                <div key={item.id}>
                {isNewDay ? <p className="mb-3 text-[15px] font-bold tracking-[-0.35px] text-[#ff1f4c]">{item.date ? `${item.date.replaceAll("-", ".")} · ` : ""}{item.day}일차</p> : null}
                <button className="flex w-full items-start gap-3 text-left" onClick={() => setSelectedPlaceId(item.id)} type="button">
                  <BadgeCheck className={`mt-0.5 h-7 w-7 shrink-0 ${stamped ? "fill-[#ff1f4c] text-white" : "fill-[#a9a9a9] text-white"}`} strokeWidth={2.6} />
                  <span className="min-w-0"><span className="block text-[20px] font-bold leading-[1.35] tracking-[-0.5px] text-[#111111]"><span className="mr-2 inline-block w-[48px] text-[18px]">{item.time}</span>{item.name}</span><span className="mt-1 block text-[15px] font-medium tracking-[-0.35px] text-[#505050]">{index === 0 ? "여행 시작" : item.travelMinutesFromPrev ? `이동 ${item.travelMinutesFromPrev}분` : "바로 근처"}</span></span>
                </button>
                </div>
              );
            })}
          </div>
          <StayLink hasStay={hasStay} />
          <CourseReasons reasons={generatedCourse.reasons} />
          <div className="sticky bottom-0 mt-6 bg-white pb-1 pt-3">
            <button className="inline-flex h-12 w-full items-center justify-center rounded-[16px] bg-[#ff1f4c] text-[18px] font-bold tracking-[-0.45px] text-white disabled:cursor-not-allowed disabled:bg-[#d4d4d4]" disabled={saveStatus === "saving"} onClick={handleMainAction} type="button">
              {mainActionLabel}
            </button>
          </div>
        </div>}
      mobileSummary={<div>
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[22px] font-bold tracking-[-0.55px] text-[#111111]">{courseTitle}</h2>
          <div className="flex shrink-0 gap-4">
            <button aria-label={savedCourse ? "코스 저장 완료" : "코스 저장"} className="tap-target" disabled={saveStatus === "saving" || Boolean(savedCourse)} onClick={handleSaveCourse} type="button"><Bookmark className={`h-7 w-7 text-[#ff1f4c] ${savedCourse ? "fill-[#ff1f4c]" : ""}`} /></button>
            <button aria-label="다시 추천받기" className="tap-target" onClick={() => setRefreshOpen(true)} type="button"><RefreshCw className="h-7 w-7" /></button>
          </div>
        </div>
        <div className="mt-4 space-y-2 text-[16px] leading-[1.45] text-[#111111]">
          <p>혼잡도: <span className={`font-semibold ${congestionColor}`}>{congestionLabel}</span></p>
          <p>이동거리({transportLabel}): {formatMetersToKm(generatedCourse.totalDistance)}</p>
          <p>총 이동시간: {formatMinutes(generatedCourse.totalTravelMinutes)}</p>
        </div>
        <button className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-[16px] bg-[#ff1f4c] text-[18px] font-bold tracking-[-0.45px] text-white disabled:cursor-not-allowed disabled:bg-[#d4d4d4]" disabled={saveStatus === "saving"} onClick={handleMainAction} type="button">
          {mainActionLabel}
        </button>
      </div>}
      panel={
        <div className="flex h-full flex-col gap-[13px] px-5 pb-28 pt-6">
          <div>
            <h1 className="text-[24px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111111]">{courseTitle}</h1>
            <div className="mt-[13px] flex flex-wrap items-center gap-1">
              <button className="inline-flex h-8 items-center justify-center rounded-full bg-[#ff1f4c] px-4 text-[14px] font-bold tracking-[-0.35px] text-white transition hover:bg-[#eb1b47] disabled:cursor-not-allowed disabled:bg-[#d4d4d4]" disabled={saveStatus === "saving"} onClick={handleMainAction} type="button">
                {mainActionLabel}
              </button>
              <button aria-label={savedCourse ? "코스 저장 완료" : "코스 저장"} className="inline-flex h-8 items-center justify-center rounded-full border border-[#ff1f4c] px-3 text-[#ff1f4c]" disabled={saveStatus === "saving" || Boolean(savedCourse)} onClick={handleSaveCourse} type="button"><Bookmark className={`h-4 w-4 ${savedCourse ? "fill-[#ff1f4c]" : ""}`} /></button>
              <button className="inline-flex h-8 items-center justify-center rounded-full bg-[#ffeaee] px-4 text-[14px] font-bold tracking-[-0.35px] text-[#111111] transition hover:bg-[#ffe0e7]" onClick={() => setRefreshOpen(true)} type="button">
                <RefreshCw className="mr-1 h-4 w-4" strokeWidth={2.2} />다시 추천받기
              </button>
            </div>
            <div className="mt-5 space-y-1 text-[16px] font-medium leading-[1.45] tracking-[-0.4px] text-[#111111]">
              <p>혼잡도: <span className={`font-semibold ${congestionColor}`}>{congestionLabel}</span></p>
              <p>이동거리({transportLabel}): {formatMetersToKm(generatedCourse.totalDistance)}</p>
              <p>총 이동시간: {formatMinutes(generatedCourse.totalTravelMinutes)}</p>
            </div>
          </div>
          <div className="flex-1 pt-[11px]">
            <div className="space-y-5 border-b border-[#e5e5ec] pb-4 text-[16px] font-semibold leading-[1.4] tracking-[-0.4px] text-[#111111]">
              {places.map((item, index) => {
                const stamped = stampedContentIds.has(item.contentId);
                const isNewDay = index === 0 || places[index - 1]?.day !== item.day;
                const dateLabel = item.date ? item.date.replaceAll("-", ".") : `${item.day}일차`;

                return (
                  <div key={item.id}>
                    {isNewDay ? <p className="mb-3 text-[14px] font-bold tracking-[-0.35px] text-[#ff1f4c]">{dateLabel} · {item.day}일차</p> : null}
                    <button className="flex w-full items-start gap-3 text-left" onClick={() => setSelectedPlaceId(item.id)} type="button">
                      <BadgeCheck className={`mt-0.5 h-8 w-8 shrink-0 ${stamped ? "fill-[#ff1f4c] text-white" : "fill-[#a9a9a9] text-white"}`} strokeWidth={2.6} />
                      <span className="min-w-0"><span className="block text-[18px] font-bold leading-[1.35] tracking-[-0.45px] text-[#111111]"><span className="mr-2 inline-block w-[50px] text-[16px]">{item.time}</span>{item.name}</span>{item.travelMinutesFromPrev !== undefined ? <span className="mt-1 block text-[15px] font-medium tracking-[-0.35px] text-[#505050]">{item.travelMinutesFromPrev > 0 ? `이동 ${item.travelMinutesFromPrev}분` : "바로 근처"}</span> : null}</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <StayLink hasStay={hasStay} />
            {saveStatus === "saved" ? <Link className="mt-2 block text-[13px] text-[#f30031] underline" href="/course/saved">저장한 코스에서 확인하기</Link> : null}
            <CourseReasons reasons={generatedCourse.reasons} />
          </div>
        </div>
      }
    />
      {refreshOpen ? <ConfirmModal confirmLabel={regenerating ? "만드는 중..." : "다시 추천받기"} description={savedCourse ? "같은 조건으로 새로운 코스를 만들어요.\n지금 코스는 저장한 코스에 남아 있어요." : "같은 조건으로 새로운 코스를 만들면\n지금 보고 있는 코스는 사라져요!\n마음에 드는 코스라면 먼저 저장해 주세요."} onClose={() => setRefreshOpen(false)} onConfirm={handleRegenerate} pending={regenerating} secondary={{ label: "조건을 바꿔서 만들기", onClick: () => { setGeneratedCourse(null); setRefreshOpen(false); window.location.assign("/course/create?step=1"); } }} title="다른 코스를 추천받을까요?" /> : null}
      {swapTarget && generatedCourse ? <SwapPlaceModal course={generatedCourse} error={swapError} onClose={() => setSwapTarget(null)} onSelect={handleSwapPlace} pendingId={swappingId} target={swapTarget} willSave={!savedCourse} /> : null}
      {reviewOpen ? <StampReviewModal mode="write" onClose={() => setReviewOpen(false)} onSave={handleCompleteCourse} saving={completing} /> : null}
      {leaveOpen ? <ConfirmModal confirmLabel="나가기" description={"저장하지 않은 코스는 다시 볼 수 없어요.\n마음에 드는 코스라면 먼저 저장해 주세요."} onClose={cancelLeave} onConfirm={() => window.history.back()} title="코스 화면에서 나갈까요?" /> : null}
      {notice ? <p className="fixed inset-x-4 bottom-[104px] z-[70] mx-auto max-w-[400px] rounded-2xl bg-[#111111] px-5 py-3 text-center text-[14px] leading-[1.5] tracking-[-0.35px] text-white shadow-lg md:bottom-8" role="alert">{notice}</p> : null}
      {stampReview ? <StampReviewModal mode="write" onClose={() => setStampReview(null)} onSave={handleSaveStampReview} saving={stampReviewSaving} /> : null}
    </>
  );
}

function StayLink({ hasStay }: { hasStay: boolean }) {
  return <Link className="mt-3 flex h-11 items-center justify-center gap-1 rounded-xl border border-[#ff1f4c] text-[15px] font-semibold tracking-[-0.35px] text-[#ff1f4c]" href="/course/result/stays"><Home className="h-4 w-4" strokeWidth={2.2} />{hasStay ? "숙소 변경하기" : "숙소 추가하기"}</Link>;
}

function CourseReasons({ reasons }: { reasons?: string[] }) {
  if (!reasons?.length) return null;
  return <section className="mt-5 rounded-xl bg-[#fff7f8] px-4 py-4"><h2 className="text-[15px] font-bold tracking-[-0.35px] text-[#111111]">이렇게 추천했어요</h2><ul className="mt-2 space-y-1.5 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">{reasons.map((reason) => <li key={reason} className="flex gap-2"><span aria-hidden="true" className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-[#ff1f4c]" />{reason}</li>)}</ul></section>;
}

function CourseResultEmptyState({ hasEmptyGeneratedCourse = false }: { hasEmptyGeneratedCourse?: boolean }) {
  return (
    <MainShell mobileFooterHidden mobileHeaderHidden>
      <section className="relative min-h-[100svh] overflow-hidden bg-white md:min-h-[calc(100vh-80px)]">
        <div aria-hidden="true" className="absolute inset-0 scale-[1.02] bg-cover bg-center bg-no-repeat blur-[6px]" style={{ backgroundImage: "url('/images/course/result-empty-map.svg')" }} />
        <div className="absolute inset-0 bg-[rgba(255,255,255,0.42)]" />
        <div className="relative mx-auto flex min-h-[calc(100vh-80px)] max-w-[1920px]">
          <aside className="hidden w-16 shrink-0 border-r border-[#e5e5ec] bg-white/95 md:block">
            <div className="flex flex-col py-6">
              <div className="flex h-[72px] flex-col items-center justify-center gap-1 border-y border-[#e5e5ec] text-[#111111]"><ArrowUpRight className="h-5 w-5" strokeWidth={2.2} /><span className="text-[11px] font-bold tracking-[-0.3px]">추천 코스</span></div>
              <Link className="flex h-[72px] flex-col items-center justify-center gap-1 border-b border-[#e5e5ec] text-[#999999]" href="/course/result/stays"><Home className="h-5 w-5" strokeWidth={2.1} /><span className="text-[11px] font-bold tracking-[-0.3px]">추천 숙소</span></Link>
              <Link className="flex h-[72px] flex-col items-center justify-center gap-1 border-b border-[#e5e5ec] text-[#999999]" href="/course/result/reviews"><MessageCircleMore className="h-5 w-5" strokeWidth={2.1} /><span className="text-[11px] font-bold tracking-[-0.3px]">코스 후기</span></Link>
            </div>
          </aside>
          <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
            <div className="absolute left-1/2 top-7 z-30 flex -translate-x-1/2 rounded-full bg-white p-1 shadow-[0_8px_30px_rgba(17,17,17,0.1)] md:hidden"><span className="rounded-full border-2 border-[#ff1f4c] px-4 py-2 text-[16px] font-semibold">추천 코스</span><Link className="px-4 py-2 text-[16px] font-semibold text-[#999]" href="/course/result/stays">추천 숙소</Link><Link className="px-4 py-2 text-[16px] font-semibold text-[#999]" href="/course/result/reviews">코스 후기</Link></div>
            <div className="w-full max-w-[400px] rounded-[28px] border border-[#d4d4d4] bg-white px-7 py-12 shadow-[0_2px_6px_rgba(17,17,17,0.08)] sm:px-10 sm:py-8">
              <div className="text-center"><h1 className="text-[18px] font-bold leading-[1.4] tracking-[-0.45px] text-[#111111]">{hasEmptyGeneratedCourse ? "조건에 맞는 코스를 찾지 못했어요" : "아직 코스가 없어요"}</h1><p className="mt-6 text-[16px] leading-[1.4] tracking-[-0.4px] text-[#111111]">{hasEmptyGeneratedCourse ? <>선택한 출발지 주변에 추천 장소가 없어요.<br />출발지나 이동 방식을 바꿔 다시 추천받아 보세요.</> : <>여행시간, 감성을 선택하면<br />나에게 맞는 하루 코스를 만들어드려요!</>}</p></div>
              <div className="mt-10 flex flex-col items-center"><Button asChild className="h-12 w-full rounded-[16px] bg-[#ff1f4c] px-5 text-[16px] font-bold tracking-[-0.4px] text-white shadow-[0_2px_6px_rgba(17,17,17,0.08)] hover:bg-[#eb1b47]"><Link href={hasEmptyGeneratedCourse ? "/course/create?step=4" : "/course/create?step=1"}><Plus className="mr-1 h-5 w-5" strokeWidth={2.4} />{hasEmptyGeneratedCourse ? "출발지 다시 선택하기" : "코스 만들기"}</Link></Button><p className="mt-4 text-center text-[14px] leading-[1.4] tracking-[-0.35px] text-[#767676]">코스 생성 후, 지도 위에 추천코스가 표기됩니다.</p></div>
            </div>
          </div>
        </div>
      </section>
    </MainShell>
  );
}

function StampControl({ eligibility, onReceiveStamp, onRequestLocation, pending }: { eligibility: StampEligibilityDto | null; onReceiveStamp: () => void; onRequestLocation: () => void; pending: boolean }) {
  const state = eligibility?.state;
  const enabled = state === "ELIGIBLE" || state === "REVIEWER";
  const label = state === "ALREADY_STAMPED" ? "스탬프 받기 (완료)" : state === "NO_LOCATION" ? "위치 권한 허용하기" : pending ? "스탬프 수령 중..." : "스탬프 받기";
  const reason = eligibility?.reason ?? (state === "NO_LOCATION" ? "위치 권한을 허용하면 스탬프 수령 가능 여부를 확인할 수 있어요." : state === "TOO_FAR" ? "현재 위치가 장소에서 2km 이상 떨어져 있어요." : state === "REVIEWER" ? "심사자 계정은 위치 권한 없이 스탬프를 받을 수 있어요." : "");
  const disabled = (!enabled && state !== "NO_LOCATION") || pending;
  return <div className="mt-4 rounded-xl border border-[#e5e5ec] p-3"><p className="text-[14px] font-bold text-[#111]">포토 스탬프</p>{reason ? <p className="mt-1 text-[12px] text-[#666]">{reason}</p> : null}<button className={`mt-3 h-9 w-full rounded-lg text-[13px] font-bold text-white ${enabled || state === "NO_LOCATION" ? state === "REVIEWER" ? "bg-[#b649f2]" : "bg-[#ff1f4c]" : "bg-[#a9a9a9]"}`} disabled={disabled} onClick={state === "NO_LOCATION" ? onRequestLocation : onReceiveStamp} type="button">{label}</button></div>;
}

function SwapButton({ onClick, type }: { onClick: () => void; type: CourseMapPlace["type"] }) {
  return <button className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#ff1f4c] text-[15px] font-semibold tracking-[-0.35px] text-[#ff1f4c]" onClick={onClick} type="button"><Repeat2 aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />{type === "MEAL" ? "이 식당 바꾸기" : "이 장소 바꾸기"}</button>;
}

function PlaceOverlay({ place, onClose, onSwap, eligibility, onReceiveStamp, onRequestLocation, stampPending }: { place: CourseMapPlace; onClose: () => void; onSwap?: () => void; eligibility: StampEligibilityDto | null; onReceiveStamp: () => void; onRequestLocation: () => void; stampPending: boolean }) {
  return (
    <>
      <div className="absolute left-4 top-4 z-20 hidden md:block">
        <div className="overflow-hidden rounded-[16px] border border-[#e5e5ec] bg-white shadow-[0px_2px_6px_rgba(17,17,17,0.08)]">
          <div className="flex h-[calc(100vh-112px)] min-h-[560px] w-[350px] flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-4"><button aria-label="뒤로" className="tap-target text-[#111111]" onClick={onClose} type="button"><ChevronLeft className="h-6 w-6" strokeWidth={1.9} /></button><button aria-label="장소 상세 닫기" className="tap-target text-[#111111]" onClick={onClose} type="button"><X className="h-6 w-6" strokeWidth={1.9} /></button></div>
            <div className="border-b border-[#e5e5ec] px-4 pb-4">
              <div className="flex h-[224px] items-center justify-center overflow-hidden rounded-[2px] bg-[#f5f5f5] text-[14px] text-[#767676]">{place.image ? <img alt={place.name} className="h-full w-full object-cover" src={place.image} /> : "이미지 준비 중"}</div>
              <div className="mt-3"><div className="flex items-start justify-between gap-2"><h3 className="text-[24px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111111]">{place.name}</h3><FavoriteButton className="-mr-2 -mt-1" image={place.image} targetId={place.contentId} targetType="SPOT" title={place.name} /></div><div className="mt-1 flex flex-wrap items-center gap-2 text-[16px] tracking-[-0.4px] text-[#111111]">{place.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
              <div className="mt-3 space-y-1 text-[16px] leading-[1.4] tracking-[-0.4px] text-[#111111]"><p>{place.address}</p><div className="flex flex-wrap items-center gap-1"><span className="font-bold">{place.status}</span><span>{place.hours}</span><ChevronDown className="h-3 w-3" strokeWidth={2} /></div><div className="flex items-center gap-1"><span className="font-bold">혼잡도</span><span className={`font-bold ${place.congestionTone}`}>{place.congestion}</span></div></div>
              <StampControl eligibility={eligibility} onReceiveStamp={onReceiveStamp} onRequestLocation={onRequestLocation} pending={stampPending} />
              {onSwap ? <SwapButton onClick={onSwap} type={place.type} /> : null}
              <PlaceInsights contentId={place.contentId} title={place.name} visitDate={place.date} zone={place.courseZone} />
            </div>
          </div>
        </div>
        <button aria-label="장소 상세 접기" className="absolute left-[350px] top-[420px] hidden h-[60px] xl:flex w-10 items-center justify-center rounded-br-[16px] rounded-tr-[16px] border border-[#e5e5ec] border-l-0 bg-white shadow-[0px_2px_6px_rgba(17,17,17,0.08)]" onClick={onClose} type="button"><ChevronLeft className="h-6 w-6 text-[#111111]" strokeWidth={1.9} /></button>
      </div>
    </>
  );
}

function MobilePlacePanel({ place, detail, images, onClose, onSwap, eligibility, onReceiveStamp, onRequestLocation, stampPending }: { place: CourseMapPlace; detail: PlaceDto | null; images: string[]; onClose: () => void; onSwap?: () => void; eligibility: StampEligibilityDto | null; onReceiveStamp: () => void; onRequestLocation: () => void; stampPending: boolean }) {
  const image = images[0] ?? detail?.image ?? place.image;
  const address = detail?.address ?? place.address;
  const overview = detail?.overview?.trim();

  return (
    <div className="min-h-full px-8 pb-8 pt-2">
      <div className="flex items-center justify-between">
        <button aria-label="일정으로 돌아가기" className="-ml-2 p-2 text-[#111111]" onClick={onClose} type="button"><ChevronLeft className="h-7 w-7" strokeWidth={1.8} /></button>
        <button aria-label="장소 상세 닫기" className="-mr-2 p-2 text-[#111111]" onClick={onClose} type="button"><X className="h-7 w-7" strokeWidth={1.8} /></button>
      </div>
      <div className="mt-4 flex items-start justify-between gap-2"><h2 className="text-[28px] font-bold tracking-[-0.7px] text-[#111111]">{detail?.title || place.name}</h2><FavoriteButton className="-mr-2" image={image} targetId={place.contentId} targetType="SPOT" title={place.name} /></div>
      <p className="mt-3 text-[15px] leading-[1.55] tracking-[-0.35px] text-[#333333]">{address}</p>
      <div className="mt-3 space-y-1 text-[15px] leading-[1.45] tracking-[-0.35px] text-[#111111]">
        <p><span className="font-bold">추천 방문시간</span> {place.time} · {place.hours.replace("예상 체류 ", "")}</p>
        <p><span className="font-bold">혼잡도</span> <span className={`font-bold ${place.congestionTone}`}>{place.congestion}</span></p>
      </div>
      <StampControl eligibility={eligibility} onReceiveStamp={onReceiveStamp} onRequestLocation={onRequestLocation} pending={stampPending} />
      {onSwap ? <SwapButton onClick={onSwap} type={place.type} /> : null}
      <PlaceInsights contentId={place.contentId} title={place.name} visitDate={place.date} zone={place.courseZone} />
      <div className="mt-4 rounded-xl border border-[#e5e5ec] px-4 py-3">
        <p className="text-[15px] font-bold text-[#111111]">이 장소를 추천하는 이유</p>
        <p className="mt-2 text-[14px] leading-[1.55] text-[#505050]">{overview || `${place.tags.join(" ")} 여행에 어울리는 추천 장소예요.`}</p>
      </div>
      {image ? <img alt={place.name} className="mt-4 aspect-[4/3] w-full rounded-[4px] object-cover" src={image} /> : <div className="mt-4 flex aspect-[4/3] items-center justify-center rounded-[4px] bg-[#f5f5f5] text-[14px] text-[#767676]">이미지 준비 중</div>}
    </div>
  );
}
