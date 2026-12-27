import type { CourseZone } from "@/types/course";

export const zoneOptions: Array<{ zone: CourseZone; label: string; cities: string }> = [
  { zone: "SEA", label: "동해 바다", cities: "강릉·양양·속초" },
  { zone: "SNOW", label: "설원·산악", cities: "평창·인제·홍천" },
  { zone: "VALLEY", label: "계곡·자연", cities: "춘천·화천·양구" },
  { zone: "RETRO", label: "레트로·문화", cities: "강릉·원주" },
  { zone: "PHOTO", label: "절경·포토", cities: "정선·태백·삼척" },
];
