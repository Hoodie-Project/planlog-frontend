"use client";

import { useState } from "react";
import { getCongestionMeta } from "@/lib/congestion";
import type { CongestionLevel } from "@/types/course";

export type CongestionBar = { key: string; label: string; name: string; value: number; level: CongestionLevel };

/** 혼잡도(0~100) 막대. 강조한 막대의 값을 기본으로 보여주고, 막대를 누르거나 가리키면 그 값으로 바뀐다. */
export function CongestionBars({ bars, highlightKey, height = 72 }: { bars: CongestionBar[]; highlightKey?: string; height?: number }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const selected = bars.find((bar) => bar.key === (activeKey ?? highlightKey)) ?? bars[0];
  if (!selected) return null;
  const meta = getCongestionMeta(selected.level);

  return (
    <div>
      <p aria-live="polite" className="text-[14px] leading-[1.4] tracking-[-0.35px] text-[#111111]">
        {selected.name} <span className={`font-bold ${meta.className}`}>{meta.label}</span> <span className="text-[#767676]">({Math.round(selected.value)}/100)</span>
      </p>
      <div className="mt-3 flex gap-[2px] border-b border-[#e5e5ec]" onMouseLeave={() => setActiveKey(null)}>
        {bars.map((bar) => {
          const active = bar.key === selected.key;
          return (
            <button key={bar.key} aria-label={`${bar.name} 혼잡도 ${getCongestionMeta(bar.level).label}, 100점 중 ${Math.round(bar.value)}점`} aria-pressed={active} className="flex min-w-0 flex-1 items-end justify-center" onClick={() => setActiveKey(bar.key)} onFocus={() => setActiveKey(bar.key)} onMouseEnter={() => setActiveKey(bar.key)} style={{ height }} type="button">
              <span className={`block w-full max-w-6 rounded-t-[4px] transition-colors ${active ? "bg-[#ff1f4c]" : "bg-[#d4d4dc]"}`} style={{ height: `${Math.max(4, bar.value)}%` }} />
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-1 flex gap-[2px]">
        {bars.map((bar) => <span key={bar.key} className={`min-w-0 flex-1 text-center text-[12px] leading-[1.4] tracking-[-0.3px] ${bar.key === selected.key ? "font-bold text-[#111111]" : "text-[#767676]"}`}>{bar.label}</span>)}
      </div>
    </div>
  );
}
