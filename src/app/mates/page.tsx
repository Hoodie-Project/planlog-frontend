"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Users } from "lucide-react";
import { listMatches, listMatchOptIns, optInMatch, withdrawMatchOptIn, type MateGroupDto, type MatchOptInDto } from "@/api/platform";
import { listSavedCourses } from "@/api/saved-courses";
import { MainShell } from "@/components/layout/MainShell";
import { formatDday, getTodayString } from "@/lib/date";
import { zoneOptions } from "@/lib/zones";
import { useAuthStore } from "@/store/auth-store";
import type { CourseZone, SavedCourseDto } from "@/types/course";

const zoneLabel = (zone: CourseZone) => zoneOptions.find((option) => option.zone === zone)?.label ?? zone;
const formatDate = (value: string) => value.slice(0, 10).replaceAll("-", ".");

export default function MatesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [optIns, setOptIns] = useState<MatchOptInDto[] | null>(null);
  const [groups, setGroups] = useState<MateGroupDto[]>([]);
  const [courses, setCourses] = useState<SavedCourseDto[]>([]);
  const [zone, setZone] = useState<CourseZone>("SEA");
  const [date, setDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [nextOptIns, nextGroups] = await Promise.all([listMatchOptIns(accessToken), listMatches(accessToken)]);
      setOptIns(nextOptIns);
      setGroups(nextGroups);
      setError(null);
    } catch {
      setError("여행 메이트 정보를 불러오지 못했어요.");
    }
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    void refresh();
    listSavedCourses(accessToken)
      .then((items) => setCourses(items.filter((course) => course.status !== "COMPLETED" && course.travelDate && course.travelDate.slice(0, 10) >= getTodayString())))
      .catch(() => setCourses([]));
  }, [accessToken, refresh]);

  const run = async (task: (token: string) => Promise<unknown>, message: string) => {
    if (!accessToken || pending) return;
    setPending(true);
    try {
      await task(accessToken);
      await refresh();
    } catch {
      setError(message);
    } finally {
      setPending(false);
    }
  };

  const isJoined = (targetZone: CourseZone, targetDate: string) => Boolean(optIns?.some((item) => item.zone === targetZone && item.travelDate.slice(0, 10) === targetDate));
  const join = (targetZone: CourseZone, targetDate: string) => run((token) => optInMatch(token, { zone: targetZone, travelDate: targetDate }), "신청하지 못했어요. 잠시 후 다시 시도해 주세요.");
  const formReady = date >= getTodayString() && !isJoined(zone, date);
  const upcoming = (optIns ?? []).filter((item) => item.travelDate.slice(0, 10) >= getTodayString());

  return (
    <MainShell>
      <div className="mx-auto w-full max-w-[432px] px-4 pb-[112px] pt-[30px] md:pb-[60px] lg:px-0">
        <nav aria-label="현재 위치" className="flex items-center gap-1 text-[14px] tracking-[-0.35px]">
          <Link className="tap-target text-[#767676]" href="/records">나의 기록</Link><ChevronRight className="h-4 w-4 text-[#767676]" />
          <span className="font-semibold text-[#111111]">여행 메이트</span>
        </nav>
        <h1 className="mt-6 text-[24px] font-bold tracking-[-0.6px] text-[#111111]">여행 메이트</h1>
        <p className="mt-1 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">같은 날 같은 감성존으로 떠나는 여행자를 찾아요. 서로 신청한 사람에게만 닉네임이 보여요.</p>
        {error ? <p className="mt-4 text-[14px] text-[#f30031]" role="alert">{error}</p> : null}

        {courses.length ? (
          <section className="mt-8">
            <h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]">내 코스로 신청하기</h2>
            <ul className="mt-3 space-y-2">
              {courses.map((course) => {
                const courseDate = course.travelDate!.slice(0, 10);
                const joined = isJoined(course.zone, courseDate);
                return (
                  <li key={course.id} className="flex items-center gap-3 rounded-2xl border border-[#f1f1f5] p-4 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
                    <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold tracking-[-0.35px] text-[#111111]">{course.title}</p><p className="mt-0.5 text-[13px] text-[#767676]">{zoneLabel(course.zone)} · {formatDate(courseDate)}</p></div>
                    <button className="h-10 shrink-0 rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold text-white disabled:bg-[#f1f1f5] disabled:text-[#767676]" disabled={joined || pending} onClick={() => join(course.zone, courseDate)} type="button">{joined ? "신청됨" : "신청"}</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section className="mt-8">
          <h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]">다른 일정으로 신청하기</h2>
          <div className="mt-3 rounded-2xl border border-[#f1f1f5] p-5 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
            <div className="flex flex-wrap gap-2">
              {zoneOptions.map((option) => <button key={option.zone} aria-pressed={zone === option.zone} className={`tap-target h-9 rounded-full border px-3 text-[14px] tracking-[-0.35px] ${zone === option.zone ? "border-[#ff1f4c] bg-[#ffeaee] font-semibold text-[#f30031]" : "border-[#e5e5ec] text-[#505050]"}`} onClick={() => setZone(option.zone)} type="button">{option.label}</button>)}
            </div>
            <label className="mt-4 block text-[14px] font-semibold tracking-[-0.35px] text-[#111111]">여행 날짜<input className="mt-2 block h-12 w-full rounded-2xl border border-[#e5e5ec] bg-white px-4 text-[16px] font-normal" min={getTodayString()} onChange={(event) => setDate(event.target.value)} type="date" value={date} /></label>
            <button className="mt-4 h-12 w-full rounded-2xl bg-[#ff1f4c] text-[15px] font-semibold text-white disabled:bg-[#d4d4d4]" disabled={!formReady || pending} onClick={() => join(zone, date)} type="button">{date && isJoined(zone, date) ? "이미 신청한 일정이에요" : "메이트 찾기 신청"}</button>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-[18px] font-bold tracking-[-0.45px] text-[#111111]">신청한 일정</h2>
          {!optIns && !error ? <p className="mt-3 text-[14px] text-[#767676]">불러오는 중이에요.</p> : null}
          {optIns && !upcoming.length ? <p className="mt-3 rounded-2xl border border-[#f1f1f5] px-5 py-8 text-center text-[14px] text-[#767676]">아직 신청한 일정이 없어요.</p> : null}
          <ul className="mt-3 space-y-3">
            {upcoming.map((item) => {
              const itemDate = item.travelDate.slice(0, 10);
              const mates = groups.find((group) => group.zone === item.zone && group.travelDate === itemDate)?.mates ?? [];
              return (
                <li key={item.id} className="rounded-2xl border border-[#f1f1f5] p-5 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
                  <div className="flex items-center gap-2"><span className="rounded-full bg-[#ff1f4c] px-2 py-0.5 text-[12px] font-bold text-white">{formatDday(itemDate)}</span><span className="text-[15px] font-semibold tracking-[-0.35px] text-[#111111]">{zoneLabel(item.zone)} · {formatDate(itemDate)}</span><button className="ml-auto h-10 px-1 text-[13px] text-[#767676] underline" disabled={pending} onClick={() => run((token) => withdrawMatchOptIn(token, item.id), "신청을 취소하지 못했어요.")} type="button">신청 취소</button></div>
                  {mates.length ? (
                    <ul className="mt-3 space-y-2">{mates.map((mate) => <li key={mate.id} className="flex items-center gap-2 text-[14px] text-[#111111]"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ffeaee] text-[#ff1f4c]"><Users className="h-4 w-4" /></span>{mate.nickname}{mate.isTrialAccount ? <span className="rounded-[4px] bg-[#f1f1f5] px-1.5 py-1 text-[11px] leading-none text-[#505050]">체험 계정</span> : null}</li>)}</ul>
                  ) : <p className="mt-3 text-[14px] leading-[1.5] text-[#767676]">아직 같은 일정의 메이트가 없어요. 신청한 여행자가 생기면 여기에 보여드려요.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </MainShell>
  );
}
