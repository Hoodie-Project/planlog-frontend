import type { CongestionLevel } from "@/types/course";

export const congestionMeta: Record<CongestionLevel, { label: string; className: string }> = {
  LOW: { label: "낮음", className: "text-[#227bff]" },
  MEDIUM: { label: "보통", className: "text-[#c76a00]" },
  HIGH: { label: "높음", className: "text-[#ff1f4c]" },
};

/** 혼잡도 데이터가 없을 때 "낮음"으로 단정하지 않는다. */
export function getCongestionMeta(level?: CongestionLevel | null) {
  return level ? congestionMeta[level] : { label: "정보 없음", className: "text-[#767676]" };
}
