"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, PawPrint, Phone, Tent } from "lucide-react";
import { getCongestion, listCampings, listPetSpots, listRelatedSpots, type CampingDto, type CongestionDto, type PlaceDto, type RelatedSpotDto } from "@/api/platform";
import { MainShell } from "@/components/layout/MainShell";
import { CongestionBars } from "@/components/tour-data/CongestionBars";
import { zoneOptions } from "@/lib/zones";
import type { CourseZone } from "@/types/course";

const tabs = [
  { id: "congestion", label: "혼잡도" },
  { id: "related", label: "함께 가는 곳" },
  { id: "pet", label: "반려동물 동반" },
  { id: "camping", label: "캠핑장" },
] as const;
type TabId = (typeof tabs)[number]["id"];

const PAGE_SIZE = 12;
const petTypes = [
  { id: "12", label: "관광지" },
  { id: "28", label: "레포츠" },
  { id: "39", label: "음식점" },
  { id: "38", label: "쇼핑" },
] as const;

/** 조건(key)이 바뀔 때마다 다시 불러오고, 늦게 도착한 이전 응답은 버린다. */
function useTourData<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({ key: "", data: null, failed: false });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ key, data: null, failed: false });
    load().then((data) => active && setState({ key, data, failed: false })).catch(() => active && setState({ key, data: null, failed: true }));
    return () => {
      active = false;
    };
    // load 는 key 로 결정된다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);

  return { data: state.data, failed: state.failed, reload: () => setRetry((value) => value + 1) };
}

export default function ExplorePage() {
  const [tab, setTab] = useState<TabId>("congestion");
  const [zone, setZone] = useState<CourseZone>("SEA");

  return (
    <MainShell mobileFooterHidden mobileHeaderHidden>
      <main className="mx-auto w-full max-w-[820px] px-6 pb-[120px] pt-8 md:px-4 md:py-[60px] lg:px-0">
        <h1 className="text-[24px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111111]">강원 여행 정보</h1>
        <p className="mt-1 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">언제 한산한지, 어디를 함께 가면 좋은지 한국관광공사 데이터로 확인해 보세요.</p>

        <div className="-mx-6 mt-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:px-0" role="tablist">
          {tabs.map((item) => <button key={item.id} aria-selected={tab === item.id} className={`h-10 shrink-0 rounded-full border px-4 text-[15px] tracking-[-0.35px] ${tab === item.id ? "border-[#ff1f4c] bg-[#ff1f4c] font-semibold text-white" : "border-[#e5e5ec] bg-white text-[#505050]"}`} onClick={() => setTab(item.id)} role="tab" type="button">{item.label}</button>)}
        </div>

        {tab === "congestion" ? <CongestionPanel /> : (
          <>
            <div className="-mx-6 mt-5 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:px-0">
              {zoneOptions.map((item) => <Chip key={item.zone} active={zone === item.zone} onClick={() => setZone(item.zone)}>{item.label}</Chip>)}
            </div>
            <p className="mt-2 text-[13px] tracking-[-0.3px] text-[#767676]">{zoneOptions.find((item) => item.zone === zone)?.cities}</p>
            {tab === "related" ? <RelatedPanel key={zone} zone={zone} /> : null}
            {tab === "pet" ? <PetPanel key={zone} zone={zone} /> : null}
            {tab === "camping" ? <CampingPanel key={zone} zone={zone} /> : null}
          </>
        )}

        <Link className="mt-10 flex h-12 w-full items-center justify-center rounded-2xl bg-[#ff1f4c] text-[16px] font-bold tracking-[-0.4px] text-white md:mx-auto md:max-w-[320px]" href="/course/create?step=1">이 정보로 코스 만들기</Link>
      </main>
    </MainShell>
  );
}

function CongestionPanel() {
  const { data, failed, reload } = useTourData<CongestionDto>("congestion", getCongestion);
  if (!data) return <PanelStatus failed={failed} onRetry={reload} />;
  if (!data.weekdays.length || !data.leastBusy || !data.busiest) return <PanelMessage>요일별 혼잡도 데이터가 아직 없어요.</PanelMessage>;

  return (
    <section className="mt-6 rounded-2xl border border-[#f1f1f5] p-6 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
      <h2 className="text-[18px] font-bold leading-[1.4] tracking-[-0.45px] text-[#111111]"><span className="text-[#ff1f4c]">{data.leastBusy.weekday}</span>에 떠나면 가장 여유로워요</h2>
      <p className="mb-6 mt-1 text-[14px] leading-[1.5] tracking-[-0.35px] text-[#505050]">가장 붐비는 {data.busiest.weekday}보다 하루 방문객이 약 {Math.round((1 - data.leastBusy.avgVisitors / data.busiest.avgVisitors) * 100)}% 적어요.</p>
      <CongestionBars bars={data.weekdays.map((day) => ({ key: day.weekdayCode, label: day.weekday.slice(0, 1), name: `${day.weekday} · 하루 평균 ${Math.round(day.avgVisitors / 1000) / 10}만 명 ·`, value: day.index, level: day.level }))} height={140} highlightKey={data.leastBusy.weekdayCode} />
      <p className="mt-4 text-[12px] leading-[1.5] tracking-[-0.3px] text-[#767676]">강원도 외지인·외국인 방문자 수의 요일별 평균이에요. 가장 한산한 요일이 0, 가장 붐비는 요일이 100입니다. 출처: 한국관광 데이터랩</p>
    </section>
  );
}

function RelatedPanel({ zone }: { zone: CourseZone }) {
  const { data, failed, reload } = useTourData<RelatedSpotDto[]>(`related-${zone}`, () => listRelatedSpots({ zone, limit: 30 }));
  const [visible, setVisible] = useState(8);
  if (!data) return <PanelStatus failed={failed} onRetry={reload} />;
  if (!data.length) return <PanelMessage>연관 관광지 데이터가 아직 없어요.</PanelMessage>;

  return (
    <>
      <ul className="mt-5 grid gap-3 md:grid-cols-2">
        {data.slice(0, visible).map((spot) => (
          <li key={`${spot.sigungu}-${spot.baseSpot}`} className="rounded-2xl border border-[#f1f1f5] p-5 shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)]">
            <p className="text-[12px] tracking-[-0.3px] text-[#767676]">{spot.sigungu}</p>
            <h2 className="mt-0.5 text-[16px] font-bold leading-[1.4] tracking-[-0.4px] text-[#111111]">{spot.baseSpot.replaceAll("/", " ")}</h2>
            <ol className="mt-3 space-y-1.5">
              {spot.related.slice(0, 3).map((item, index) => <li key={item.name} className="flex items-center gap-2 text-[14px] leading-[1.4] tracking-[-0.35px] text-[#111111]"><span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ffeaee] text-[12px] font-bold text-[#f30031]">{index + 1}</span><span className="truncate">{item.name.replaceAll("/", " ")}</span><span className="ml-auto shrink-0 text-[12px] text-[#767676]">{item.category}</span></li>)}
            </ol>
          </li>
        ))}
      </ul>
      {visible < data.length ? <MoreButton onClick={() => setVisible((count) => count + 8)} /> : null}
    </>
  );
}

function PetPanel({ zone }: { zone: CourseZone }) {
  const [type, setType] = useState<string>("12");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const { data, failed, reload } = useTourData<PlaceDto[]>(`pet-${zone}-${type}`, () => listPetSpots({ zone, contentTypeId: type, numOfRows: 100 }));
  const places = [...(data ?? [])].sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)));

  return (
    <>
      <div className="mt-4 flex gap-2">{petTypes.map((item) => <Chip key={item.id} active={type === item.id} onClick={() => { setType(item.id); setVisible(PAGE_SIZE); }}>{item.label}</Chip>)}</div>
      {!data ? <PanelStatus failed={failed} onRetry={reload} /> : !places.length ? <PanelMessage>이 지역에 등록된 반려동물 동반 장소가 없어요.</PanelMessage> : (
        <>
          <PlaceGrid>
            {places.slice(0, visible).map((place) => <PlaceCard key={place.contentId} address={place.address} image={place.image} title={place.title}><Tag><PawPrint className="h-3 w-3" />동반 가능</Tag></PlaceCard>)}
          </PlaceGrid>
          {visible < places.length ? <MoreButton onClick={() => setVisible((count) => count + PAGE_SIZE)} /> : null}
        </>
      )}
    </>
  );
}

function CampingPanel({ zone }: { zone: CourseZone }) {
  const [petOnly, setPetOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const { data, failed, reload } = useTourData<CampingDto[]>(`camping-${zone}`, () => listCampings({ zone, numOfRows: 100 }));
  const campings = (data ?? []).filter((camping) => !petOnly || camping.petAllowed);

  return (
    <>
      <div className="mt-4 flex gap-2"><Chip active={petOnly} onClick={() => { setPetOnly((value) => !value); setVisible(PAGE_SIZE); }}>반려동물 동반 가능만</Chip></div>
      {!data ? <PanelStatus failed={failed} onRetry={reload} /> : !campings.length ? <PanelMessage>조건에 맞는 캠핑장이 없어요.</PanelMessage> : (
        <>
          <PlaceGrid>
            {campings.slice(0, visible).map((camping) => (
              <PlaceCard key={camping.contentId} address={camping.address} description={camping.intro} image={camping.image} tel={camping.tel} title={camping.name}>
                {camping.induty ? <Tag><Tent className="h-3 w-3" />{camping.induty.split(",")[0]}</Tag> : null}
                {camping.petAllowed ? <Tag><PawPrint className="h-3 w-3" />동반 가능</Tag> : null}
              </PlaceCard>
            ))}
          </PlaceGrid>
          {visible < campings.length ? <MoreButton onClick={() => setVisible((count) => count + PAGE_SIZE)} /> : null}
        </>
      )}
    </>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={active} className={`h-9 shrink-0 rounded-full border px-3 text-[14px] tracking-[-0.35px] ${active ? "border-[#ff1f4c] bg-[#ffeaee] font-semibold text-[#f30031]" : "border-[#e5e5ec] bg-white text-[#505050]"}`} onClick={onClick} type="button">{children}</button>;
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#f6f6f6] px-2 text-[12px] font-semibold tracking-[-0.3px] text-[#505050]">{children}</span>;
}

function PlaceGrid({ children }: { children: React.ReactNode }) {
  return <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

function PlaceCard({ title, address, description, image, tel, children }: { title: string; address?: string; description?: string; image?: string | null; tel?: string; children: React.ReactNode }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <li className="flex overflow-hidden rounded-2xl border border-[#f1f1f5] bg-white shadow-[0px_2px_6px_-1px_rgba(17,17,17,0.08)] sm:block">
      {image && !imageFailed ? <img alt="" className="w-[116px] shrink-0 bg-[#f6f6f6] object-cover sm:h-[150px] sm:w-full" loading="lazy" onError={() => setImageFailed(true)} src={image.replace(/^http:/, "https:")} /> : <div className="flex w-[116px] shrink-0 items-center justify-center bg-[#f6f6f6] text-[12px] text-[#767676] sm:h-[150px] sm:w-full">사진 준비 중</div>}
      <div className="min-w-0 flex-1 p-4">
        <div className="flex flex-wrap gap-1">{children}</div>
        <h2 className="mt-2 line-clamp-2 text-[15px] font-bold leading-[1.4] tracking-[-0.35px] text-[#111111]">{title}</h2>
        {description ? <p className="mt-1 line-clamp-2 text-[13px] leading-[1.4] tracking-[-0.3px] text-[#505050]">{description}</p> : null}
        {address ? <p className="mt-1.5 flex gap-1 text-[12px] leading-[1.4] tracking-[-0.3px] text-[#767676]"><MapPin className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2">{address.replace("강원특별자치도 ", "")}</span></p> : null}
        {tel ? <a className="mt-1.5 flex items-center gap-1 text-[12px] leading-[1.4] text-[#505050] underline" href={`tel:${tel.replace(/[^0-9+]/g, "")}`}><Phone className="h-3.5 w-3.5 shrink-0" />{tel}</a> : null}
      </div>
    </li>
  );
}

function MoreButton({ onClick }: { onClick: () => void }) {
  return <button className="mt-4 h-11 w-full rounded-2xl border border-[#e5e5ec] text-[14px] font-semibold tracking-[-0.35px] text-[#505050]" onClick={onClick} type="button">더 보기</button>;
}

function PanelMessage({ children }: { children: React.ReactNode }) {
  return <p className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-12 text-center text-[14px] tracking-[-0.35px] text-[#767676]">{children}</p>;
}

function PanelStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (!failed) return <PanelMessage>불러오는 중이에요.</PanelMessage>;
  return <div className="mt-6 rounded-2xl border border-[#f1f1f5] px-6 py-10 text-center"><p className="text-[14px] tracking-[-0.35px] text-[#767676]">정보를 불러오지 못했어요.</p><button className="mt-3 h-9 rounded-full bg-[#ff1f4c] px-4 text-[14px] font-semibold text-white" onClick={onRetry} type="button">다시 시도</button></div>;
}
