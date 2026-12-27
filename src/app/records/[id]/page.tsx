"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronRight, Download, Share2 } from "lucide-react";
import { ApiError } from "@/api/client";
import { getRecord, type RecordDto } from "@/api/platform";
import { MainShell } from "@/components/layout/MainShell";
import { formatRecordDate, formatRecordNights, renderRecordCard } from "@/lib/record-card";
import { zoneOptions } from "@/lib/zones";
import { useAuthStore } from "@/store/auth-store";

export default function RecordDetailPage() {
  const { id } = useParams<{ id: string }>();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [record, setRecord] = useState<RecordDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setError(null);
    getRecord(accessToken, id)
      .then((data) => active && setRecord(data))
      .catch((reason: unknown) => active && setError(reason instanceof ApiError && reason.status === 404 ? "기록을 찾을 수 없어요." : "기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요."));
    return () => {
      active = false;
    };
  }, [accessToken, id]);

  const createFile = async (target: RecordDto) => new File([await renderRecordCard(target)], `planlog-${formatRecordDate(target.travelDate)}.png`, { type: "image/png" });

  const saveFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSave = async () => {
    if (!record || isRendering) return;
    setIsRendering(true);
    setMessage(null);
    try {
      saveFile(await createFile(record));
      setMessage("기록 카드를 이미지로 저장했어요.");
    } catch {
      setMessage("이미지를 만들지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsRendering(false);
    }
  };

  const handleShare = async () => {
    if (!record || isRendering) return;
    setIsRendering(true);
    setMessage(null);
    try {
      const file = await createFile(record);
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: record.title });
        } catch (reason) {
          // 사용자가 공유 창을 닫은 경우는 오류가 아니다. 그 밖에는 이미지로라도 남긴다.
          if (reason instanceof DOMException && reason.name === "AbortError") return;
          saveFile(file);
          setMessage("공유 창을 열지 못해 이미지로 저장했어요.");
        }
      } else {
        saveFile(file);
        setMessage("이 브라우저는 바로 공유를 지원하지 않아 이미지로 저장했어요.");
      }
    } catch {
      setMessage("이미지를 만들지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsRendering(false);
    }
  };

  const stats = record ? [
    { label: "방문 장소", value: record.spotCount !== null ? `${record.spotCount}곳` : null },
    { label: "획득 스탬프", value: `${record.stamps.length}개` },
    { label: "총 이동거리", value: record.totalDistance !== null ? `${(record.totalDistance / 1000).toFixed(1)}km` : null },
    { label: "여행 기간", value: formatRecordNights(record.nights) },
  ].filter((item): item is { label: string; value: string } => item.value !== null) : [];

  return (
    <MainShell>
      <div className="mx-auto w-full max-w-[432px] px-4 pb-[112px] pt-[30px] lg:px-0">
        <nav aria-label="현재 위치" className="flex items-center gap-1 text-[14px] tracking-[-0.35px]"><Link className="tap-target text-[#767676]" href="/records">나의 기록</Link><ChevronRight className="h-4 w-4 text-[#767676]" /><span className="font-semibold text-[#111111]">여행 기록</span></nav>
        {error ? <p className="mt-8 text-[14px] text-[#f30031]">{error}</p> : null}
        {!error && !record ? <p className="mt-8 text-[14px] text-[#767676]">{accessToken ? "불러오는 중이에요." : "로그인하면 여행 기록을 볼 수 있어요."}</p> : null}
        {record ? (
          <>
            <article className="mt-6 overflow-hidden rounded-2xl border border-[#ffc5d1] bg-white shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
              {record.image ? <img alt="" className="h-[220px] w-full object-cover" src={record.image.replace(/^http:/, "https:")} /> : null}
              <div className="p-6">
                <p className="text-[14px] font-extrabold tracking-[-0.35px] text-[#f30031]">PLANLOG</p>
                <p className="mt-2 text-[14px] leading-[1.4] tracking-[-0.35px] text-[#767676]">{formatRecordDate(record.travelDate)} · {record.location}</p>
                <h1 className="mt-1 text-[22px] font-bold leading-[1.4] tracking-[-0.55px] text-[#111111]">{record.title}</h1>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {record.mood ? <span className="rounded-full bg-[#ffeaee] px-3 py-1 text-[13px] font-semibold text-[#f30031]">{record.mood}</span> : null}
                  <span className="rounded-full bg-[#f6f6f6] px-3 py-1 text-[13px] text-[#505050]">{zoneOptions.find((item) => item.zone === record.zone)?.label}</span>
                </div>
                <p className="mt-4 whitespace-pre-line text-[16px] leading-[1.6] tracking-[-0.4px] text-[#111111]">{record.note}</p>
              </div>
            </article>
            <div className="mt-3 flex gap-2">
              <button className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-[#ff1f4c] text-[15px] font-semibold text-[#f30031] disabled:opacity-50" disabled={isRendering} onClick={handleSave} type="button"><Download className="h-4 w-4" />이미지 저장</button>
              <button className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#ff1f4c] text-[15px] font-semibold text-white disabled:opacity-50" disabled={isRendering} onClick={handleShare} type="button"><Share2 className="h-4 w-4" />공유하기</button>
            </div>
            <p aria-live="polite" className="mt-2 min-h-5 text-center text-[13px] text-[#505050]">{message}</p>

            <section className="mt-6">
              <h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]">여행 요약</h2>
              <dl className="mt-3 grid grid-cols-2 gap-2">{stats.map((item) => <div key={item.label} className="rounded-2xl border border-[#f1f1f5] p-4 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]"><dt className="text-[13px] text-[#505050]">{item.label}</dt><dd className="mt-1 text-[20px] font-bold tracking-[-0.5px] text-[#111111]">{item.value}</dd></div>)}</dl>
            </section>
            {record.stamps.length ? <section className="mt-8"><h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]">획득한 스탬프</h2><ul className="mt-3 space-y-2">{record.stamps.map((stamp) => <li key={stamp.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#f1f1f5] px-4 py-3 text-[14px] text-[#111111]"><span className="truncate font-semibold">{stamp.title}</span><span className="shrink-0 text-[13px] text-[#767676]">{zoneOptions.find((item) => item.zone === stamp.zone)?.label}</span></li>)}</ul></section> : null}
            {record.savedCourseId ? <Link className="mt-8 flex h-12 items-center justify-center rounded-2xl border border-[#e5e5ec] text-[15px] font-semibold text-[#111111]" href={`/course/saved/${encodeURIComponent(record.savedCourseId)}`}>이 여행의 코스 보기</Link> : null}
          </>
        ) : null}
      </div>
    </MainShell>
  );
}
