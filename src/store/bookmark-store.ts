import { create } from "zustand";
import { createBookmark, deleteBookmark, listBookmarks, type BookmarkDto, type BookmarkType } from "@/api/bookmarks";

type BookmarkTarget = { targetType: BookmarkType; targetId: string; title: string; image?: string; dDayDate?: string };

type BookmarkStore = {
  token: string | null;
  items: BookmarkDto[] | null;
  failed: boolean;
  load: (accessToken: string, force?: boolean) => Promise<void>;
  toggle: (accessToken: string, target: BookmarkTarget) => Promise<void>;
};

const isSame = (item: BookmarkDto, target: Pick<BookmarkTarget, "targetType" | "targetId">) =>
  item.targetType === target.targetType && item.targetId === target.targetId;

/** 즐겨찾기 목록. 여러 화면의 하트 버튼이 같은 상태를 보도록 한곳에서 관리한다. */
export const useBookmarkStore = create<BookmarkStore>()((set, get) => ({
  token: null,
  items: null,
  failed: false,
  load: async (accessToken, force = false) => {
    if (!force && get().token === accessToken) return;
    set({ token: accessToken, items: null, failed: false });
    try {
      const items = await listBookmarks(accessToken);
      if (get().token === accessToken) set({ items });
    } catch {
      if (get().token === accessToken) set({ token: null, failed: true });
    }
  },
  toggle: async (accessToken, target) => {
    const existing = get().items?.find((item) => isSame(item, target));
    if (existing) {
      await deleteBookmark(accessToken, existing.id);
      set((state) => ({ items: state.items?.filter((item) => item.id !== existing.id) ?? null }));
      return;
    }
    const created = await createBookmark(accessToken, target);
    set((state) => ({ items: [created, ...(state.items ?? []).filter((item) => !isSame(item, target))] }));
  },
}));
