import { getTodayString } from "@/lib/date";
import type { CoursePreferenceInput } from "@/lib/schemas";
import type { CourseDto, CourseStyle, CourseTransport, CourseZone, CreateCourseRequest } from "@/types/course";

const moodToZoneMap: Record<CoursePreferenceInput["mood"], CourseZone> = {
  "동해 바다": "SEA",
  "설원·산악": "SNOW",
  "계곡·자연": "VALLEY",
  "레트로·문화": "RETRO",
  "절경·포토": "PHOTO",
};

const tripStyleToStyleMap: Record<CoursePreferenceInput["tripStyle"], CourseStyle> = {
  "혼자 떠나요": "SOLO",
  "반려동물과 함께": "PET",
  "가족과 함께": "FAMILY",
  "조용히 쉬고 싶어요": "CALM",
};

const transportModeToTransportMap: Record<CoursePreferenceInput["transportMode"], CourseTransport> = {
  "역에서 시작": "KTX",
  "터미널에서 시작": "WALK",
  "자동차로 이동": "CAR",
};

/**
 * 출발지 좌표 — 백엔드 `GET /stations`(src/common/stations.constants.ts)와 동일한 값.
 * 키는 `originOptions`(lib/mock-data.ts)의 드롭다운 라벨과 글자 단위로 정확히 일치해야 한다.
 * 불일치하면 `toCreateCourseRequest`에서 좌표가 undefined 가 되어 startMapX/Y 가 전송되지 않는다.
 */
const originCoordinateMap: Record<string, { mapX: string; mapY: string }> = {
  // 기차역
  강릉역: { mapX: "128.8990861", mapY: "37.7637611" },
  정동진역: { mapX: "129.0333167", mapY: "37.6913583" },
  묵호역: { mapX: "129.108231", mapY: "37.546056" },
  동해역: { mapX: "129.1227611", mapY: "37.4979778" },
  평창역: { mapX: "128.43000", mapY: "37.56222" },
  진부역: { mapX: "128.57472", mapY: "37.64250" },
  만종역: { mapX: "127.89639", mapY: "37.35639" },
  원주역: { mapX: "127.92167", mapY: "37.31611" },
  // 버스터미널
  강릉시외버스터미널: { mapX: "128.8727967", mapY: "37.7608166" },
  속초시외버스터미널: { mapX: "128.5911960", mapY: "38.2112685" },
  춘천시외버스터미널: { mapX: "127.7186036", mapY: "37.8631676" },
  원주종합버스터미널: { mapX: "127.9308306", mapY: "37.3446533" },
  동해종합버스터미널: { mapX: "129.1008707", mapY: "37.5362230" },
  삼척시외버스터미널: { mapX: "129.1695957", mapY: "37.4416886" },
  태백시외버스터미널: { mapX: "128.9873939", mapY: "37.1788841" },
  // 자동차 출발 도시 — 각 시·군청 좌표(OpenStreetMap Nominatim 지오코딩, 터미널 좌표와 동일한 출처).
  // 렌터카는 한 구간 최대 30km 기준이라 시청 단위 정밀도로 충분하다.
  // 묵호는 독립 시·군이 아니라 동해시 내 지역이어서 묵호역 좌표를 출발 앵커로 쓴다.
  강릉: { mapX: "128.8758622", mapY: "37.7517986" },
  속초: { mapX: "128.5919679", mapY: "38.2073219" },
  동해: { mapX: "129.1144920", mapY: "37.5247630" },
  묵호: { mapX: "129.108231", mapY: "37.546056" },
  삼척: { mapX: "129.1651922", mapY: "37.4499133" },
  평창: { mapX: "128.3902034", mapY: "37.3707694" },
  정선: { mapX: "128.6608560", mapY: "37.3806106" },
  태백: { mapX: "128.9857716", mapY: "37.1640924" },
  춘천: { mapX: "127.7302041", mapY: "37.8813828" },
  원주: { mapX: "127.9224090", mapY: "37.3406680" },
  인제: { mapX: "128.1703897", mapY: "38.0697225" },
  양양: { mapX: "128.6190050", mapY: "38.0754940" },
};

/**
 * 선택한 감성존까지 두 시간 넘게 걸려 코스를 만들 수 없는 출발지.
 * 백엔드의 출발지 거리 검사(START_ZONE_MAX_MINUTES) 결과를 옮긴 것으로, 고르기 전에 알려주는 용도다.
 */
const unreachableOrigins: Record<CourseZone, string[]> = {
  SEA: ["만종역", "원주역", "춘천시외버스터미널", "원주종합버스터미널"],
  SNOW: [],
  VALLEY: ["강릉역", "정동진역", "묵호역", "동해역", "진부역", "강릉시외버스터미널", "동해종합버스터미널", "삼척시외버스터미널", "태백시외버스터미널", "강릉", "동해", "묵호", "삼척", "정선", "태백"],
  RETRO: [],
  PHOTO: ["속초시외버스터미널", "춘천시외버스터미널", "원주종합버스터미널", "춘천"],
};

export function isOriginReachable(mood: string, origin: string) {
  const zone = moodToZoneMap[mood as CoursePreferenceInput["mood"]];
  return !zone || !unreachableOrigins[zone].includes(origin);
}

export function parseCourseCreateStep(value: string | null) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4) {
    return 1;
  }

  return parsed;
}

export function toCreateCourseRequest(preferences: CoursePreferenceInput): CreateCourseRequest {
  const coordinates = originCoordinateMap[preferences.originLabel];

  return {
    zone: moodToZoneMap[preferences.mood],
    transport: transportModeToTransportMap[preferences.transportMode],
    style: tripStyleToStyleMap[preferences.tripStyle],
    nights: preferences.nights,
    spotCount: 3,
    travelDate: preferences.arrivalDate,
    startTime: preferences.arrivalTime,
    startMapX: coordinates?.mapX,
    startMapY: coordinates?.mapY,
    debug: false,
  };
}

/** 보고 있는 코스와 같은 조건. 저장한 코스를 연 경우처럼 생성 조건이 남아 있지 않으면 코스 정보로 만든다 */
export function toRegenerateRequest(course: CourseDto, lastRequest: CreateCourseRequest | null): CreateCourseRequest {
  const travelDate = course.congestion?.date;
  // 박수·날짜까지 같아야 이 코스를 만든 조건이다. 다르면 먼저 만들었던 다른 코스의 조건이다.
  const isSameCourse = lastRequest
    && lastRequest.zone === course.zone
    && lastRequest.transport === course.transport
    && lastRequest.style === course.style
    && (lastRequest.nights ?? 0) === course.nights
    && (!lastRequest.travelDate || !travelDate || lastRequest.travelDate === travelDate);
  if (lastRequest && isSameCourse) return lastRequest;
  return {
    zone: course.zone,
    transport: course.transport,
    style: course.style,
    nights: course.nights,
    spotCount: 3,
    travelDate: travelDate && travelDate >= getTodayString() ? travelDate : undefined,
    debug: false,
  };
}

export function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainMinutes = minutes % 60;

  if (hours === 0) {
    return `${remainMinutes}분`;
  }

  return remainMinutes ? `${hours}시간 ${remainMinutes}분` : `${hours}시간`;
}

export function formatMetersToKm(meters: number) {
  return `${(meters / 1000).toFixed(1)}km`;
}

export function toCourseResultView(course: CourseDto) {
  const firstDay = course.days[0];

  return {
    title: `${course.zoneLabel} 코스가 완성됐어요`,
    summary: course.summary,
    timeline: firstDay?.items.map((item) => ({
      time: item.arriveTime,
      name: item.title,
      meta: `이동 ${item.travelMinutesFromPrev}분 · 체류 ${item.stayMinutes}분`,
    })) ?? [],
    stats: {
      "총 거리": formatMetersToKm(course.totalDistance),
      "이동 시간": formatMinutes(course.totalTravelMinutes),
      일정: `${course.days.length}일`,
      숙박: `${course.nights}박`,
    },
    reasons: [
      `1. 선택한 감성존 ${course.zoneLabel} 기준으로 코스를 생성했습니다.`,
      `2. 이동 수단 ${course.transport} 기준으로 동선을 조정했습니다.`,
      `3. 총 ${course.days.length}일 일정과 ${course.totalTravelMinutes}분 이동 시간을 계산했습니다.`,
      course.congestion ? `4. ${course.congestion.message}` : "4. 실시간 TourAPI 데이터로 동선을 구성했습니다.",
    ],
  };
}
