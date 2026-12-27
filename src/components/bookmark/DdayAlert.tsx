"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { listUpcomingBookmarks } from "@/api/bookmarks";
import { getNotificationSettings } from "@/api/platform";
import { listUpcomingSavedCourses } from "@/api/saved-courses";
import { useAuthStore } from "@/store/auth-store";

const WITHIN_DAYS = 30;

type AlertItem = { key: string; title: string; daysUntil: number; href: string; kind: string };

/** 30일 안에 다가오는 저장 코스와 즐겨찾기 축제를 알려준다. 마이페이지의 D-Day 알림을 끄면 표시하지 않는다. */
export function DdayAlert({ className = "" }: { className?: string }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [items, setItems] = useState<AlertItem[]>([]);

  useEffect(() => {
    let active = true;
    setItems([]);
    if (!accessToken) return;

    const load = async () => {
      const settings = await getNotificationSettings(accessToken);
      if (!settings.ddayAlert) return;
      const [courses, bookmarks] = await Promise.all([listUpcomingSavedCourses(accessToken, 3), listUpcomingBookmarks(accessToken, WITHIN_DAYS)]);
      if (!active) return;
      setItems(
        [
          ...courses.map((course) => ({ key: course.id, title: course.title, daysUntil: course.daysUntil, href: `/course/saved/${encodeURIComponent(course.id)}`, kind: "여행" })),
          ...bookmarks.map((bookmark) => ({ key: bookmark.id, title: bookmark.title, daysUntil: bookmark.daysUntil, href: "/records/favorites", kind: "축제" })),
        ]
          .filter((item) => item.daysUntil >= 0 && item.daysUntil <= WITHIN_DAYS)
          .sort((a, b) => a.daysUntil - b.daysUntil)
          .slice(0, 3)
      );
    };

    // 알림은 부가 정보라 실패하면 표시하지 않는다.
    void load().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [accessToken]);

  if (!items.length) return null;

  return (
    <section aria-label="D-Day 알림" className={`rounded-2xl border border-[#ffd2db] bg-[#fff7f8] px-5 py-4 text-left ${className}`}>
      <h2 className="flex items-center gap-1.5 text-[14px] font-bold tracking-[-0.35px] text-[#111111]"><Bell className="h-4 w-4 text-[#ff1f4c]" strokeWidth={2.2} />다가오는 일정</h2>
      <ul className="mt-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link className="flex min-h-[44px] items-center gap-2 text-[14px] tracking-[-0.35px] text-[#111111]" href={item.href}>
              <span className="inline-flex h-6 min-w-[48px] shrink-0 items-center justify-center rounded-full bg-[#ff1f4c] px-2 text-[12px] font-bold text-white">{item.daysUntil === 0 ? "D-DAY" : `D-${item.daysUntil}`}</span>
              <span className="min-w-0 truncate">{item.title}</span>
              <span className="ml-auto shrink-0 text-[12px] text-[#767676]">{item.kind}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#767676]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
