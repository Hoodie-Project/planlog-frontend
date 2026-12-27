import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CoursePreferenceDraft } from "@/lib/schemas";
import type { CourseDto, CreateCourseRequest } from "@/types/course";

export type SavedCourseStatus = "WAITING" | "IN_PROGRESS" | "COMPLETED";

export type SavedCourse = {
  id: string;
  title: string;
  date: string;
  spotCount: number;
  status: SavedCourseStatus;
  zone: CourseDto["zone"];
  review?: string;
};

type CourseStore = {
  preferences: CoursePreferenceDraft;
  generatedCourse: CourseDto | null;
  /** 마지막 코스 생성 조건. 같은 조건으로 다시 추천받을 때 쓴다 */
  lastRequest: CreateCourseRequest | null;
  activeSavedCourseId: string | null;
  savedCourses: SavedCourse[];
  updatePreferences: (payload: Partial<CoursePreferenceDraft>) => void;
  setGeneratedCourse: (course: CourseDto | null) => void;
  setActiveSavedCourseId: (id: string | null) => void;
  setLastRequest: (request: CreateCourseRequest) => void;
  saveGeneratedCourse: () => string | null;
  startCourse: (courseId: string) => void;
  completeCourse: (courseId: string, review: string) => void;
  resetPreferences: () => void;
};

const defaultPreferences: CoursePreferenceDraft = {
  mood: "",
  tripStyle: "",
  arrivalDate: "",
  arrivalTime: "",
  nights: 0,
  transportMode: "",
  originLabel: "",
};

/**
 * 저장 코스의 실제 출처는 백엔드(`GET /saved-courses`)다.
 * 과거에는 데모용 목업 3건이 초기값이었는데, 저장 코스가 0건인 사용자에게
 * 이 목업이 실제 데이터처럼 노출되고 탭하면 404 막다른 화면으로 빠져서 제거했다.
 */
const initialSavedCourses: SavedCourse[] = [];

export const useCourseStore = create<CourseStore>()(
  persist(
    (set, get) => ({
      preferences: defaultPreferences,
      generatedCourse: null,
      lastRequest: null,
      activeSavedCourseId: null,
      savedCourses: initialSavedCourses,
      updatePreferences: (payload) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            nights: state.preferences.nights ?? 0,
            ...payload,
          },
        })),
      setGeneratedCourse: (generatedCourse) => set({ generatedCourse, activeSavedCourseId: null }),
      setActiveSavedCourseId: (activeSavedCourseId) => set({ activeSavedCourseId }),
      setLastRequest: (lastRequest) => set({ lastRequest }),
      saveGeneratedCourse: () => {
        const { generatedCourse, preferences, savedCourses } = get();

        if (!generatedCourse) {
          return null;
        }

        const id = `generated-${generatedCourse.zone}-${generatedCourse.summary}`;
        const existing = savedCourses.find((course) => course.id === id);

        if (existing) {
          return existing.id;
        }

        set({
          savedCourses: [
            {
              id,
              title: `${generatedCourse.zoneLabel} 하루 코스`,
              date: preferences.arrivalDate || "여행 날짜 미정",
              spotCount: generatedCourse.days[0]?.items.length ?? 0,
              status: "WAITING",
              zone: generatedCourse.zone,
            },
            ...savedCourses,
          ],
        });

        return id;
      },
      startCourse: (courseId) =>
        set((state) => ({
          savedCourses: state.savedCourses.map((course) => (course.id === courseId && course.status === "WAITING" ? { ...course, status: "IN_PROGRESS" } : course)),
        })),
      completeCourse: (courseId, review) =>
        set((state) => ({
          savedCourses: state.savedCourses.map((course) => (course.id === courseId && course.status === "IN_PROGRESS" ? { ...course, status: "COMPLETED", review } : course)),
        })),
      resetPreferences: () => set({ preferences: defaultPreferences }),
    }),
    {
      name: "planlog-course-create",
      storage: createJSONStorage(() => sessionStorage),
      // v2: 목업 저장 코스 제거. 이전 세션에 남아 있는 목업도 버린다.
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as Partial<CourseStore> | undefined;
        if (!state) return state;
        if (version < 2) return { ...state, savedCourses: [] };
        return state;
      },
      partialize: (state) => ({
        preferences: state.preferences,
        generatedCourse: state.generatedCourse,
        lastRequest: state.lastRequest,
        activeSavedCourseId: state.activeSavedCourseId,
        savedCourses: state.savedCourses,
      }),
    }
  )
);
