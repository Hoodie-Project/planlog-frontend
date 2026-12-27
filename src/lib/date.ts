/** "YYYY-MM-DD", "YYYY.MM.DD", ISO 문자열을 로컬 날짜(자정)로 변환합니다. 해석할 수 없으면 null. */
function toLocalDate(value: string | Date): Date | null {
  if (typeof value === "string") {
    const dateOnly = /^(\d{4})[-.](\d{2})[-.](\d{2})$/.exec(value);
    if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * 오늘부터 대상 날짜까지 남은 일수를 날짜 단위로 반환합니다.
 */
export const getDaysUntil = (targetDate: string | Date): number => {
  const target = toLocalDate(targetDate);
  if (!target) return Number.NaN;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

/** D-Day 표기. 당일은 "D-DAY", 지난 날짜는 "D+n" */
export const formatDday = (targetDate: string | Date): string => {
  const days = getDaysUntil(targetDate);
  if (Number.isNaN(days)) return "날짜 미정";
  if (days === 0) return "D-DAY";
  return days > 0 ? `D-${days}` : `D+${-days}`;
};

/** 오늘 날짜(로컬 기준) "YYYY-MM-DD". toISOString 은 UTC 라 오전 9시 전에는 어제가 된다. */
export const getTodayString = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
