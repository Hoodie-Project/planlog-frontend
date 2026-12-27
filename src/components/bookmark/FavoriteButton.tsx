"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import type { BookmarkType } from "@/api/bookmarks";
import { useAuthStore } from "@/store/auth-store";
import { useBookmarkStore } from "@/store/bookmark-store";

type FavoriteButtonProps = { targetType: BookmarkType; targetId: string; title: string; image?: string | null; dDayDate?: string; className?: string };

export function FavoriteButton({ targetType, targetId, title, image, dDayDate, className = "" }: FavoriteButtonProps) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const openLoginModal = useAuthStore((state) => state.openLoginModal);
  const load = useBookmarkStore((state) => state.load);
  const toggle = useBookmarkStore((state) => state.toggle);
  const active = useBookmarkStore((state) => Boolean(accessToken && state.items?.some((item) => item.targetType === targetType && item.targetId === targetId)));
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (accessToken) void load(accessToken);
  }, [accessToken, load]);

  const handleClick = async () => {
    if (!accessToken) return openLoginModal("manual");
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      await toggle(accessToken, { targetType, targetId, title: title.slice(0, 150), image: image || undefined, dDayDate });
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <button aria-label={`${title} 즐겨찾기 ${active ? "해제" : "추가"}`} aria-pressed={active} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${className}`} disabled={pending} onClick={handleClick} title={failed ? "저장하지 못했어요. 다시 눌러 주세요." : undefined} type="button">
      <Heart className={`h-6 w-6 ${active ? "fill-[#ff1f4c] text-[#ff1f4c]" : failed ? "text-[#f30031]" : "text-[#999999]"}`} strokeWidth={1.9} />
    </button>
  );
}
