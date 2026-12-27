"use client";

import { useMemo, useRef, useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import "dayjs/locale/ko";
import { ChevronDown, ChevronLeft, ChevronUp } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import coffeeIcon from "@/asset/svgs/coffee.svg";
import familyHomeIcon from "@/asset/svgs/family-home.svg";
import forestIcon from "@/asset/svgs/forest.svg";
import busIcon from "@/asset/svgs/bus.svg";
import carFillIcon from "@/asset/svgs/mingcute_car-fill.svg";
import subwayVariantIcon from "@/asset/svgs/mdi_subway-variant.svg";
import mountainFlagIcon from "@/asset/svgs/mountain-flag.svg";
import personIcon from "@/asset/svgs/person.svg";
import petsIcon from "@/asset/svgs/pets.svg";
import photoCameraIcon from "@/asset/svgs/photo-camera.svg";
import sentimentCalmIcon from "@/asset/svgs/sentiment-calm.svg";
import wavesIcon from "@/asset/svgs/waves.svg";
import courseCheckIcon from "@/asset/svgs/course-check.svg";
import { generateCourse } from "@/api/courses/generate";
import { MainShell } from "@/components/layout/MainShell";
import { isOriginReachable, parseCourseCreateStep, toCreateCourseRequest } from "@/lib/course-create";
import { originOptions, transportOptions } from "@/lib/mock-data";
import { coursePreferenceSchema, courseStep1Schema, courseStep2Schema, courseStep3Schema, courseStep4Schema, getMinimumArrivalTimeForToday, isArrivalDateTodayOrLater, isArrivalTimeInFutureForToday } from "@/lib/schemas";
import { useCourseStore } from "@/store/course-store";

const totalSteps = 4;
type TransportOption = (typeof transportOptions)[number];
const transportOptionSet = new Set<TransportOption>(transportOptions);
const step1ThemeIcons = {
  sea: {
    base: wavesIcon.src,
  },
  snow: {
    base: mountainFlagIcon.src,
  },
  valley: {
    base: forestIcon.src,
  },
  retro: {
    base: coffeeIcon.src,
  },
  photo: {
    base: photoCameraIcon.src,
  },
} as const;
const step2CompanionIcons = {
  solo: {
    base: personIcon.src,
  },
  family: {
    base: familyHomeIcon.src,
  },
  pet: {
    base: petsIcon.src,
  },
  calm: {
    base: sentimentCalmIcon.src,
  },
} as const;

const stepLabels = ["여행 테마", "동행자 유형", "여행 시작 날짜", "여행 시작 장소"];
const step2Options = [
  {
    key: "혼자 떠나요",
    label: "혼자 떠나요",
    description: "나만의 속도로 천천히",
    icon: step2CompanionIcons.solo,
  },
  {
    key: "가족과 함께",
    label: "가족과 함께",
    description: "이동 부담이 적은 코스로",
    icon: step2CompanionIcons.family,
  },
  {
    key: "반려동물과 함께",
    label: "반려동물과 함께",
    description: "함께 갈 수 있는 장소 중심으로",
    icon: step2CompanionIcons.pet,
  },
  {
    key: "조용히 쉬고 싶어요",
    label: "조용히 쉬고 싶어요",
    description: "덜 붐비고 여유로운 장소로",
    icon: step2CompanionIcons.calm,
  },
] as const;
const defaultArrivalTime = "10:00";
const step4TransportIcons = {
  rail: subwayVariantIcon.src,
  bus: busIcon.src,
  car: carFillIcon.src,
} as const;
const step4TransportOptions = [
  {
    key: "역에서 시작",
    label: "역에서 시작해요",
    description: "KTX·기차역 기준으로 코스 생성",
    icon: step4TransportIcons.rail,
  },
  {
    key: "터미널에서 시작",
    label: "터미널에서 시작해요",
    description: "버스터미널 기준으로 코스 생성",
    icon: step4TransportIcons.bus,
  },
  {
    key: "자동차로 이동",
    label: "자동차로 이동해요",
    description: "선택한 도시 중심으로 코스 생성",
    icon: step4TransportIcons.car,
  },
] as const;

dayjs.locale("ko");

export function CourseCreateFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const step = parseCourseCreateStep(searchParams.get("step"));

  const preferences = useCourseStore((state) => state.preferences);
  const updatePreferences = useCourseStore((state) => state.updatePreferences);
  const setGeneratedCourse = useCourseStore((state) => state.setGeneratedCourse);
  const setLastRequest = useCourseStore((state) => state.setLastRequest);
  const resetPreferences = useCourseStore((state) => state.resetPreferences);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [step4DropdownOpen, setStep4DropdownOpen] = useState(false);
  const dateFieldRef = useRef<HTMLButtonElement | null>(null);
  const timeFieldRef = useRef<HTMLButtonElement | null>(null);

  const selectedTransport = transportOptionSet.has(preferences.transportMode as TransportOption)
    ? (preferences.transportMode as TransportOption)
    : null;
  const originList = useMemo(
    () => (selectedTransport ? originOptions[selectedTransport] : []),
    [selectedTransport]
  );
  const sortedOrigins = [...originList].sort((a, b) => Number(isOriginReachable(preferences.mood ?? "", b)) - Number(isOriginReachable(preferences.mood ?? "", a)));
  const isCarMode = preferences.transportMode === "자동차로 이동";
  const step4SelectLabel = preferences.transportMode === "역에서 시작" ? "역 선택" : preferences.transportMode === "터미널에서 시작" ? "터미널 선택" : "도시 선택";

  const goStep = (nextStep: number) => {
    router.replace(`/course/create?step=${nextStep}`);
  };

  const validateCurrentStep = () => {
    switch (step) {
      case 1:
        return courseStep1Schema.safeParse(preferences);
      case 2:
        return courseStep2Schema.safeParse(preferences);
      case 3:
        return courseStep3Schema.safeParse(preferences);
      case 4:
        return courseStep4Schema.safeParse(preferences);
      default:
        return courseStep1Schema.safeParse(preferences);
    }
  };

  const currentStepValidation = validateCurrentStep();
  const originReachable = isOriginReachable(preferences.mood ?? "", preferences.originLabel ?? "");
  const canProceed = currentStepValidation.success && !isSubmitting && (step !== 4 || originReachable);
  const arrivalDateValue = preferences.arrivalDate ? dayjs(preferences.arrivalDate) : null;
  const arrivalTimeValue = preferences.arrivalTime ? dayjs(`2026-01-01T${preferences.arrivalTime}`) : null;
  const selectedMeridiem = arrivalTimeValue ? (arrivalTimeValue.hour() >= 12 ? "오후" : "오전") : null;
  const minimumArrivalDate = dayjs().startOf("day");
  const minimumArrivalTime = arrivalDateValue?.isSame(dayjs(), "day") ? dayjs(getMinimumArrivalTimeForToday()) : undefined;

  const handleArrivalDateChange = (value: Dayjs | null) => {
    const arrivalDate = value?.isValid() && isArrivalDateTodayOrLater(value.format("YYYY-MM-DD")) ? value.format("YYYY-MM-DD") : "";
    // 시간을 아직 고르지 않았으면 오전 10시로 채워 한 단계를 줄인다. 원하면 바꿀 수 있다.
    const candidateTime = preferences.arrivalTime || defaultArrivalTime;
    const arrivalTime = arrivalDate && !isArrivalTimeInFutureForToday(arrivalDate, candidateTime) ? "" : arrivalDate ? candidateTime : preferences.arrivalTime;
    updatePreferences({ arrivalDate, arrivalTime });
  };

  const handleArrivalTimeChange = (value: Dayjs | null) => {
    updatePreferences({
      arrivalTime: value?.isValid() && (!preferences.arrivalDate || isArrivalTimeInFutureForToday(preferences.arrivalDate, value.format("HH:mm"))) ? value.format("HH:mm") : "",
    });
  };

  const handleTransportModeChange = (option: TransportOption) => {
    setStep4DropdownOpen(false);
    updatePreferences({
      transportMode: option,
      originLabel: "",
    });
  };

  const handleOriginSelect = (value: string) => {
    setStep4DropdownOpen(false);
    updatePreferences({ originLabel: value });
  };

  const handleNext = async () => {
    setError(null);

    if (!currentStepValidation.success) {
      setError(currentStepValidation.error.issues[0]?.message ?? "입력값을 확인해 주세요.");
      return;
    }

    if (step < totalSteps) {
      goStep(step + 1);
      return;
    }

    const finalValidation = coursePreferenceSchema.safeParse(preferences);
    if (!finalValidation.success) {
      setError(finalValidation.error.issues[0]?.message ?? "입력값을 확인해 주세요.");
      return;
    }

    try {
      setIsSubmitting(true);
      const request = toCreateCourseRequest(finalValidation.data);
      const course = await generateCourse(request);

      if (course.days.every((day) => day.items.length === 0)) {
        setGeneratedCourse(null);
        setError("선택한 출발지 주변에서 방문할 장소를 찾지 못했어요. 다른 출발지나 이동 방식을 선택해 주세요.");
        return;
      }

      setGeneratedCourse(course);
      setLastRequest(request);
      resetPreferences();
      router.push("/course/result");
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "코스 생성에 실패했습니다.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MainShell mobileFooterHidden mobileHeaderHidden>
      <div className="mx-auto max-w-[1240px] px-8 pb-[112px] pt-6 sm:px-4 sm:py-[60px] lg:px-0">
        <div className="mx-auto flex w-full max-w-[432px] flex-col gap-10 sm:gap-16">
          <div className="relative flex h-7 items-center justify-between px-1 sm:hidden">
            <button aria-label="이전 화면" className="tap-target inline-flex h-8 w-8 items-center justify-start text-[#111]" onClick={() => (step > 1 ? goStep(step - 1) : router.back())} type="button">
              <ChevronLeft className="h-6 w-6" strokeWidth={1.7} />
            </button>
            <h1 className="absolute left-1/2 -translate-x-1/2 text-[16px] font-bold tracking-[-0.4px] text-[#111]">코스 만들기</h1>
            <span className="text-[13px] tracking-[-0.3px] text-[#767676]">{step}/{totalSteps}</span>
          </div>
          <div className="hidden h-8 items-center gap-[5px] overflow-hidden text-[14px] font-bold tracking-[-0.35px] sm:flex">
              {stepLabels.map((label, index) => {
                const current = index + 1;
                const active = current === step;
                const completed = current < step;

                return (
                  <div key={label} className="flex items-center gap-[5px]">
                    <div className="flex items-center gap-1">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[14px] leading-none ${
                          active ? "bg-[#f30031] text-white" : "bg-[#e5e5ec] text-[#999]"
                        }`}
                      >
                        {completed ? (
                          <img alt="" aria-hidden="true" className="h-5 w-5" src={courseCheckIcon.src} />
                        ) : (
                          current
                        )}
                      </span>
                      <span className={`hidden min-[400px]:inline ${active ? "text-[#111]" : "text-[#999]"}`}>{label}</span>
                    </div>
                    {current !== totalSteps ? <span className="h-px w-3 bg-[#e5e5ec]" /> : null}
                  </div>
                );
              })}
          </div>

          {step === 1 ? (
            <div className="flex flex-col gap-7 sm:gap-10">
              <div className="w-full max-w-[352px]">
                  <h1 className="text-[22px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111] sm:text-[24px]">
                    오늘은 어떤 감성이 끌리나요?
                  </h1>
                  <p className="mt-1 text-[15px] leading-[1.5] tracking-[-0.4px] text-[#111] sm:text-[18px] sm:leading-[1.4] sm:tracking-[-0.45px]">
                    원하는 감성을 선택하면 장소를 추천해드려요. (택 1)
                  </p>
                </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-2">
                  {[
                    { key: "동해 바다", label: "동해 바다", icon: step1ThemeIcons.sea },
                    { key: "설원·산악", label: "설원·산악", icon: step1ThemeIcons.snow },
                    { key: "계곡·자연", label: "계곡·자연", icon: step1ThemeIcons.valley },
                    { key: "레트로·문화", label: "레트로·문화", icon: step1ThemeIcons.retro },
                    { key: "절경·포토", label: "절경·포토", icon: step1ThemeIcons.photo },
                  ].map((option) => {
                    const active = preferences.mood === option.key;

                    return (
                      <button
                        key={option.key}
                        className={`relative h-[108px] min-w-0 rounded-[14px] border text-left shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors sm:h-[60px] sm:rounded-lg ${
                          active ? "border-[#ff1f4c] bg-[#ffeaee]" : "border-[#f1f1f5] bg-white"
                        }`}
                        onClick={() => updatePreferences({ mood: option.key })}
                        type="button"
                      >
                        <span aria-hidden="true" className="absolute left-1/2 top-[29px] h-5 w-5 -translate-x-1/2 overflow-hidden sm:left-[5px] sm:top-[5px] sm:h-6 sm:w-6 sm:translate-x-0">
                          <img alt="" className="h-full w-full object-contain" src={option.icon.base} />
                        </span>
                        <span
                          className={`absolute left-0 top-[61px] w-full whitespace-nowrap text-center text-[12px] font-semibold leading-[1.4] sm:left-[5px] sm:top-[33px] sm:w-auto sm:text-left sm:text-[14px] ${
                            active ? "text-[#ff1f4c]" : "text-[#111]"
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="flex flex-col gap-10 sm:gap-16">
              <div className="flex flex-col gap-7 sm:gap-10">
                <div className="w-full max-w-[352px]">
                  <h1 className="text-[22px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111] sm:text-[24px]">
                    이번 여행은 어떤 모습인가요?
                  </h1>
                  <p className="mt-1 text-[15px] leading-[1.5] tracking-[-0.4px] text-[#111] sm:text-[18px] sm:leading-[1.4] sm:tracking-[-0.45px]">
                    일행 유무에 따라 여행 코스를 추천해드려요. (택 1)
                  </p>
                </div>

                <div className="flex flex-col gap-[10px]">
                  {step2Options.map((option) => {
                    const active = preferences.tripStyle === option.key;

                    return (
                      <button
                        key={option.key}
                        className={`relative h-[54px] w-full rounded-[14px] border text-left shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors sm:h-[60px] sm:rounded-2xl ${
                          active ? "border-[#ff1f4c] bg-[#ffeaee]" : "border-[#f1f1f5] bg-white"
                        }`}
                        onClick={() => updatePreferences({ tripStyle: option.key })}
                        type="button"
                      >
                        <span aria-hidden="true" className="absolute left-[17px] top-[17px] h-5 w-5 overflow-hidden sm:left-[13px] sm:top-[13px] sm:h-8 sm:w-8">
                          <img
                            alt=""
                            className={`h-5 w-5 object-contain sm:h-8 sm:w-8 ${
                              active
                                ? "brightness-0 saturate-100% [filter:invert(14%)_sepia(100%)_saturate(5616%)_hue-rotate(339deg)_brightness(96%)_contrast(118%)]"
                                : ""
                            }`}
                            src={option.icon.base}
                          />
                        </span>
                        <span className="absolute left-[50px] right-3 top-[9px] flex flex-col items-start gap-0 sm:left-[61px] sm:top-[19px] sm:flex-row sm:items-center sm:gap-2">
                          <span
                            className={`text-[12px] font-semibold leading-[1.4] sm:text-[14px] ${
                              active ? "text-[#ff1f4c]" : "text-[#111]"
                            }`}
                          >
                            {option.label}
                          </span>
                          <span
                            className={`text-[10px] leading-[1.4] tracking-[-0.25px] sm:text-[12px] sm:tracking-[-0.3px] ${
                              active ? "text-[#ff1f4c]" : "text-[#111]"
                            }`}
                          >
                            {option.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <LocalizationProvider localeText={{ okButtonLabel: "확인", cancelButtonLabel: "취소", previousMonth: "이전 달", nextMonth: "다음 달" }} adapterLocale="ko" dateAdapter={AdapterDayjs}>
              <div className="flex flex-col gap-10 sm:gap-16">
                <div className="flex flex-col gap-7 sm:gap-10">
                  <div className="w-full max-w-[431px]">
                    <h1 className="text-[22px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111] sm:text-[24px]">
                      언제 여행을 시작하나요?
                    </h1>
                    <p className="mt-1 text-[15px] leading-[1.5] tracking-[-0.4px] text-[#111] sm:text-[18px] sm:leading-[1.4] sm:tracking-[-0.45px]">
                      선택한 시간을 기준으로 첫 장소와 이동 순서를 조정해요. (택 1)
                    </p>
                  </div>

                  <div className="relative h-[272px] w-full sm:h-[290px]">
                    <div className="absolute left-0 right-0 top-0">
                      <p className="text-[13px] font-bold leading-[1.4] tracking-[-0.35px] text-[#111] sm:text-[14px]">여행지 도착 날짜</p>
                      <button
                        ref={dateFieldRef}
                        className={`mt-3 h-[46px] w-full rounded-[14px] border px-[14px] text-left shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors sm:h-[60px] sm:rounded-2xl sm:px-[19px] ${
                          preferences.arrivalDate ? "border-[#ff1f4c]" : "border-[#f1f1f5]"
                        }`}
                        onClick={() => setDatePickerOpen(true)}
                        type="button"
                      >
                        <span className={preferences.arrivalDate ? "text-[13px] text-[#ff1f4c] sm:text-[14px]" : "text-[13px] text-[#999] sm:text-[14px]"}>
                          {arrivalDateValue?.isValid() ? arrivalDateValue.format("YYYY.MM.DD dddd") : <><span className="sm:hidden">YYYY-MM-DD</span><span className="hidden sm:inline">날짜를 선택해 주세요.</span></>}
                        </span>
                      </button>
                    </div>

                    <div className="absolute left-0 right-0 top-[94px] sm:top-[108px]">
                      <p className="text-[13px] font-bold leading-[1.4] tracking-[-0.35px] text-[#111] sm:text-[14px]">여행지 도착 시간</p>
                      <button
                        ref={timeFieldRef}
                        className={`mt-3 flex h-[46px] w-full items-center rounded-[14px] border px-[10px] text-left shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors sm:h-[60px] sm:rounded-2xl sm:px-[19px] ${
                          preferences.arrivalTime ? "border-[#ff1f4c]" : "border-[#f1f1f5]"
                        }`}
                        onClick={() => setTimePickerOpen(true)}
                        type="button"
                      >
                        <span className="flex items-center gap-1 sm:hidden">
                          {(["오전", "오후"] as const).map((meridiem) => (
                            <span key={meridiem} className={`rounded-[9px] px-2 py-1 text-[11px] ${selectedMeridiem === meridiem ? "border border-[#ff1f4c] text-[#ff1f4c]" : "bg-[#f1f1f5] text-[#777]"}`}>{meridiem}</span>
                          ))}
                          <span className={preferences.arrivalTime ? "ml-2 text-[13px] text-[#ff1f4c]" : "ml-2 text-[13px] text-[#999]"}>{arrivalTimeValue?.isValid() ? arrivalTimeValue.locale("ko").format("hh:mm") : "00:00"}</span>
                        </span>
                        <span className={`hidden sm:inline ${preferences.arrivalTime ? "text-[14px] text-[#ff1f4c]" : "text-[14px] text-[#999]"}`}>
                          {arrivalTimeValue?.isValid() ? arrivalTimeValue.locale("ko").format("A hh:mm") : "시간을 선택해 주세요."}
                        </span>
                      </button>
                    </div>

                    <div className="absolute left-0 right-0 top-[188px] sm:top-[216px]">
                      <p className="text-[14px] font-bold leading-[1.4] tracking-[-0.35px] text-[#111]">여행 기간</p>
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
                        {([
                          { value: 0, label: "당일치기", description: "하루 동안" },
                          { value: 1, label: "1박 2일", description: "여유롭게" },
                          { value: 2, label: "2박 3일", description: "깊이 있게" },
                        ] as const).map((option) => {
                          const active = (preferences.nights ?? 0) === option.value;

                          return (
                            <button
                              key={option.value}
                              className={`flex h-[68px] flex-col justify-center rounded-2xl border px-3 text-left transition-colors sm:px-5 ${
                                active ? "border-[#ff1f4c] bg-[#fff7f8]" : "border-[#f1f1f5] bg-white"
                              }`}
                              onClick={() => updatePreferences({ nights: option.value })}
                              type="button"
                            >
                              <span className={`text-[15px] font-bold tracking-[-0.35px] ${active ? "text-[#ff1f4c]" : "text-[#111]"}`}>{option.label}</span>
                              <span className="mt-1 text-[12px] tracking-[-0.3px] text-[#777]">{option.description}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <DatePicker
                      format="YYYY.MM.DD dddd"
                      minDate={minimumArrivalDate}
                      onChange={handleArrivalDateChange}
                      onClose={() => setDatePickerOpen(false)}
                      open={datePickerOpen}
                      slotProps={{
                        desktopPaper: {
                          sx: {
                            mt: 1,
                          },
                        },
                        popper: {
                          anchorEl: dateFieldRef.current,
                          disablePortal: true,
                          placement: "bottom-start",
                        },
                        textField: {
                          sx: { display: "none" },
                        },
                      }}
                      value={arrivalDateValue}
                    />
                    <TimePicker
                      ampm
                      format="A hh:mm"
                      minTime={minimumArrivalTime}
                      timeSteps={{ minutes: 15 }}
                      onChange={handleArrivalTimeChange}
                      onClose={() => setTimePickerOpen(false)}
                      open={timePickerOpen}
                      slotProps={{
                        desktopPaper: {
                          sx: {
                            mt: 1,
                          },
                        },
                        popper: {
                          anchorEl: timeFieldRef.current,
                          disablePortal: true,
                          placement: "bottom-start",
                        },
                        textField: {
                          sx: { display: "none" },
                        },
                      }}
                      value={arrivalTimeValue}
                    />
                  </div>
                </div>
              </div>
            </LocalizationProvider>
          ) : null}

          {step === 4 ? (
            <div className="flex flex-col gap-10 sm:gap-16">
              <div className="flex flex-col gap-7 sm:gap-10">
                <div className="w-full max-w-[431px]">
                  <h1 className="text-[22px] font-bold leading-[1.4] tracking-[-0.6px] text-[#111] sm:text-[24px]">
                    어디서 여행을 시작할까요?
                  </h1>
                  <p className="mt-1 text-[15px] leading-[1.5] tracking-[-0.4px] text-[#111] sm:text-[18px] sm:leading-[1.4] sm:tracking-[-0.45px]">
                    이동 방식에 따라 시작 지점을 선택해요. (택 1)
                  </p>
                </div>

                <div className="flex flex-col gap-[10px]">
                  {step4TransportOptions.map((option) => {
                    const active = preferences.transportMode === option.key;

                    return (
                      <button
                        key={option.key}
                        className={`flex w-full items-center gap-4 rounded-2xl border p-[14px] text-left shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors ${
                          active ? "border-[#f30031] bg-[#ffeaee]" : "border-[#f1f1f5] bg-white"
                        }`}
                        onClick={() => handleTransportModeChange(option.key)}
                        type="button"
                      >
                        <img
                          alt=""
                          aria-hidden="true"
                          className={`h-8 w-8 object-contain ${
                            active
                              ? "brightness-0 saturate-100% [filter:invert(19%)_sepia(100%)_saturate(4215%)_hue-rotate(336deg)_brightness(104%)_contrast(102%)]"
                              : ""
                          }`}
                          src={option.icon}
                        />
                        <span className="flex min-w-0 flex-col items-start gap-0 sm:flex-row sm:items-center sm:gap-2">
                          <span className={`text-[14px] font-semibold leading-[1.4] ${active ? "text-[#f30031]" : "text-[#111]"}`}>
                            {option.label}
                          </span>
                          <span className={`text-[11px] leading-[1.4] tracking-[-0.3px] sm:text-[12px] ${active ? "text-[#f30031]" : "text-[#111]"}`}>
                            {option.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedTransport ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-[16px] font-bold leading-[1.4] tracking-[-0.4px] text-[#111]">{step4SelectLabel}</p>
                    {originList.some((origin) => !isOriginReachable(preferences.mood ?? "", origin)) ? <p className="-mt-1 text-[12px] leading-[1.4] tracking-[-0.3px] text-[#767676]">{preferences.mood} 지역까지 두 시간 넘게 걸리는 곳은 고를 수 없어요.</p> : null}

                    {isCarMode ? (
                      <div className="grid grid-cols-3 overflow-hidden rounded-2xl border border-[#e5e5ec] bg-white shadow-[0px_1px_4px_-1px_rgba(17,17,17,0.08)] sm:grid-cols-4">
                        {originList.map((origin) => {
                          const reachable = isOriginReachable(preferences.mood ?? "", origin);
                          const active = reachable && preferences.originLabel === origin;

                          return (
                            <button
                              key={origin}
                              className={`flex h-[52px] items-center justify-center border-b border-r border-[#e5e5ec] px-5 text-[16px] tracking-[-0.4px] ${
                                active ? "bg-[#ffeaee] font-semibold text-[#f30031]" : reachable ? "text-[#505050]" : "bg-[#f7f7fa] text-[#a9a9a9]"
                              }`}
                              disabled={!reachable}
                              onClick={() => handleOriginSelect(origin)}
                              type="button"
                            >
                              {origin}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="relative">
                        <button
                          className={`flex h-[60px] w-full items-center justify-between rounded-2xl border px-[19px] shadow-[0px_2px_6px_0px_rgba(17,17,17,0.08)] transition-colors ${
                            preferences.originLabel ? "border-[#ff1f4c]" : "border-[#f1f1f5]"
                          }`}
                          onClick={() => setStep4DropdownOpen((prev) => !prev)}
                          type="button"
                        >
                          <span className={preferences.originLabel ? "text-[14px] text-[#ff1f4c]" : "text-[14px] text-[#999]"}>
                            {preferences.originLabel || "선택해 주세요."}
                          </span>
                          {step4DropdownOpen ? (
                            <ChevronUp
                              aria-hidden="true"
                              className={preferences.originLabel ? "h-6 w-6 text-[#ff1f4c]" : "h-6 w-6 text-[#999]"}
                              strokeWidth={1.75}
                            />
                          ) : (
                            <ChevronDown
                              aria-hidden="true"
                              className={preferences.originLabel ? "h-6 w-6 text-[#ff1f4c]" : "h-6 w-6 text-[#999]"}
                              strokeWidth={1.75}
                            />
                          )}
                        </button>

                        {step4DropdownOpen ? (
                          <div className="relative z-50 mt-3 max-h-[300px] w-full touch-pan-y overflow-y-auto overscroll-contain rounded-2xl border border-[#ff1f4c] bg-white shadow-[0px_2px_3px_rgba(17,17,17,0.08)] sm:absolute sm:left-0 sm:top-[72px] sm:mt-0 sm:max-h-[360px]">
                            {sortedOrigins.map((origin, index) => (
                              <button
                                key={origin}
                                className={`flex h-[60px] w-full items-center bg-white px-[18px] text-left text-[16px] tracking-[-0.4px] text-[#111] hover:bg-[#f6f6f6] disabled:bg-[#f7f7fa] disabled:text-[#a9a9a9] ${index !== 0 ? "border-t border-[#e5e5ec]" : ""}`}
                                disabled={!isOriginReachable(preferences.mood ?? "", origin)}
                                onClick={() => handleOriginSelect(origin)}
                                type="button"
                              >
                                {origin}
                                {isOriginReachable(preferences.mood ?? "", origin) ? null : <span className="ml-auto text-[12px]">2시간 이상 걸려요</span>}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="sticky bottom-[88px] -mx-8 flex items-center justify-between bg-white/95 px-9 py-4 backdrop-blur sm:bottom-0 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
            <button
              className={`hidden h-9 items-center justify-center rounded-full px-5 text-[18px] tracking-[-0.45px] transition-colors disabled:cursor-not-allowed sm:inline-flex ${
                step === 1 ? "bg-[#f1f1f5] text-[#505050]" : "bg-[#ff1f4c] text-white"
              }`}
              disabled={step === 1 || isSubmitting}
              onClick={() => goStep(step - 1)}
              type="button"
            >
              이전
            </button>
            <button
              className={`inline-flex h-11 w-full items-center justify-center rounded-[14px] px-5 text-[14px] font-semibold tracking-[-0.35px] transition-colors disabled:cursor-not-allowed sm:h-9 sm:w-auto sm:rounded-full sm:text-[18px] sm:font-normal sm:tracking-[-0.45px] ${
                canProceed ? "bg-[#f30031] text-white" : "bg-[#f1f1f5] text-[#505050]"
              }`}
              disabled={!canProceed}
              onClick={handleNext}
              type="button"
            >
              {step === totalSteps ? (isSubmitting ? "코스 생성 중..." : "코스 만들기") : "다음"}
            </button>
          </div>
        </div>
      </div>
    </MainShell>
  );
}
