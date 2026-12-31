import type { AppLang, CityConfig, WeatherSnapshot } from "@/types/weehours";
import { WEATHER_LABELS } from "./i18n";

export type SkyPhase = "night" | "dawn" | "morning" | "day" | "golden" | "dusk";

export interface CityTimeInfo {
  timeText: string; // HH:MM
  secondsText: string; // SS
  dateKey: string; // YYYY-MM-DD in city tz
  dayLabel: string; // e.g., Wed 30 Dec
  hourFloat: number; // 0..24
  phase: SkyPhase;
  offsetMinutes: number;
}

export interface OverlapStatus {
  inOverlap: boolean;
  myAwake: boolean;
  partnerAwake: boolean;
  minutesUntilChange: number;
  changeMyLocalTime: string; // HH:MM in viewer's timezone
  diffHours: number;
}

export function parseClockToHourFloat(clock: string, fallbackHour: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((clock || "").trim());
  if (!m) return fallbackHour;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallbackHour;
  return h + min / 60;
}

export function sanitizeClock(clock: string, fallback: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec((clock || "").trim());
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function isAwakeAt(hourFloat: number, wakeStr: string, sleepStr: string): boolean {
  const wake = parseClockToHourFloat(wakeStr, 7.5);
  const sleep = parseClockToHourFloat(sleepStr, 23.5);
  if (wake === sleep) return true;
  if (wake < sleep) {
    // Typical schedule, e.g. 07:30 -> 23:30
    return hourFloat >= wake && hourFloat < sleep;
  }
  // Night-owl schedule crossing midnight, e.g. 09:00 -> 01:30
  return hourFloat >= wake || hourFloat < sleep;
}

function getTzParts(date: Date, timeZone: string) {
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
    const year = Number(get("year"));
    const month = Number(get("month"));
    const day = Number(get("day"));
    const rawHour = Number(get("hour"));
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(get("minute"));
    const second = Number(get("second"));
    const weekday = get("weekday");
    return { year, month, day, hour, minute, second, weekday };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      weekday: "UTC",
    };
  }
}

export function getCityOffsetMinutes(date: Date, timeZone: string): number {
  const p = getTzParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

export function parseSolarHour(isoStr?: string): number | null {
  if (!isoStr) return null;
  const m = /T(\d{2}):(\d{2})/.exec(isoStr);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h + min / 60;
}

export function formatSolarClock(isoStr?: string): string {
  if (!isoStr) return "";
  const m = /T(\d{2}:\d{2})/.exec(isoStr);
  return m ? m[1] : "";
}

export function getSkyPhase(
  hourFloat: number,
  sunriseIso?: string,
  sunsetIso?: string
): SkyPhase {
  const sunrise = parseSolarHour(sunriseIso);
  const sunset = parseSolarHour(sunsetIso);

  if (sunrise !== null && sunset !== null && sunset > sunrise + 1.5) {
    const dawnStart = Math.max(0, sunrise - 0.85);
    const dawnEnd = sunrise + 0.65;
    const goldenStart = Math.max(dawnEnd, sunset - 1.15);
    const morningEnd = Math.min(goldenStart, sunrise + 3.4);
    const goldenEnd = Math.min(24, sunset + 0.35);
    const duskEnd = Math.min(24, sunset + 1.25);

    if (hourFloat >= dawnStart && hourFloat < dawnEnd) return "dawn";
    if (hourFloat >= dawnEnd && hourFloat < morningEnd) return "morning";
    if (hourFloat >= morningEnd && hourFloat < goldenStart) return "day";
    if (hourFloat >= goldenStart && hourFloat < goldenEnd) return "golden";
    if (hourFloat >= goldenEnd && hourFloat < duskEnd) return "dusk";
    return "night";
  }

  if (hourFloat >= 5.2 && hourFloat < 7.2) return "dawn";
  if (hourFloat >= 7.2 && hourFloat < 11.5) return "morning";
  if (hourFloat >= 11.5 && hourFloat < 16.8) return "day";
  if (hourFloat >= 16.8 && hourFloat < 19.2) return "golden";
  if (hourFloat >= 19.2 && hourFloat < 21.0) return "dusk";
  return "night";
}

export function getCityTimeInfo(
  date: Date,
  timeZone: string,
  lang: AppLang,
  sunriseIso?: string,
  sunsetIso?: string
): CityTimeInfo {
  const p = getTzParts(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  const hourFloat = p.hour + p.minute / 60;
  const dateKey = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
  let dayLabel = `${p.weekday} ${p.month}/${p.day}`;
  try {
    dayLabel = new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-GB", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    // keep fallback
  }

  return {
    timeText: `${pad(p.hour)}:${pad(p.minute)}`,
    secondsText: pad(p.second),
    dateKey,
    dayLabel,
    hourFloat,
    phase: getSkyPhase(hourFloat, sunriseIso, sunsetIso),
    offsetMinutes: getCityOffsetMinutes(date, timeZone),
  };
}

export function getSkyGradient(phase: SkyPhase, weatherCode?: number): string {
  const isRainy = weatherCode !== undefined && weatherCode >= 51;
  switch (phase) {
    case "dawn":
      return isRainy
        ? "linear-gradient(155deg, #27314a 0%, #5c536e 55%, #b88b7d 100%)"
        : "linear-gradient(155deg, #1f2a4a 0%, #6f5278 48%, #f09d67 100%)";
    case "morning":
      return isRainy
        ? "linear-gradient(155deg, #33465c 0%, #546a7b 55%, #8ea0ad 100%)"
        : "linear-gradient(155deg, #1d4e89 0%, #3d84b8 55%, #87c4e5 100%)";
    case "day":
      return isRainy
        ? "linear-gradient(155deg, #2c3e50 0%, #4b6173 55%, #758c9b 100%)"
        : "linear-gradient(155deg, #17569b 0%, #2d82c7 52%, #6ec1e4 100%)";
    case "golden":
      return isRainy
        ? "linear-gradient(155deg, #34334d 0%, #7d5661 55%, #c78b6b 100%)"
        : "linear-gradient(155deg, #2c2d5c 0%, #a84d62 46%, #f59b56 100%)";
    case "dusk":
      return "linear-gradient(155deg, #13182e 0%, #2b274d 55%, #69415e 100%)";
    case "night":
    default:
      return "linear-gradient(155deg, #070b17 0%, #101933 55%, #1c294d 100%)";
  }
}

export function classifyWeatherCode(
  code: number
): "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm" {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return "snow";
  if (code >= 95) return "storm";
  return "partly";
}

export function formatWeatherSummary(weather: WeatherSnapshot | null, lang: AppLang): string {
  if (!weather) return lang === "ko" ? "날씨 확인 중" : "Checking sky";
  const key = classifyWeatherCode(weather.weatherCode);
  return `${Math.round(weather.temperature)}°C · ${WEATHER_LABELS[key][lang]}`;
}

export function formatDurationShort(totalMinutes: number, lang: AppLang): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (lang === "ko") {
    if (h > 0 && m > 0) return `${h}시간 ${m}분`;
    if (h > 0) return `${h}시간`;
    return `${m}분`;
  }
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function computeOverlapStatus(
  now: Date,
  myTz: string,
  myWake: string,
  mySleep: string,
  partnerTz: string,
  partnerWake: string,
  partnerSleep: string
): OverlapStatus {
  const infoA = getCityTimeInfo(now, myTz, "en");
  const infoB = getCityTimeInfo(now, partnerTz, "en");
  const diffHours = Math.round(((infoA.offsetMinutes - infoB.offsetMinutes) / 60) * 2) / 2;

  const myAwake = isAwakeAt(infoA.hourFloat, myWake, mySleep);
  const partnerAwake = isAwakeAt(infoB.hourFloat, partnerWake, partnerSleep);
  const inOverlap = myAwake && partnerAwake;

  for (let step = 5; step <= 24 * 60; step += 5) {
    const probe = new Date(now.getTime() + step * 60_000);
    const a = getCityTimeInfo(probe, myTz, "en");
    const b = getCityTimeInfo(probe, partnerTz, "en");
    const probeOverlap =
      isAwakeAt(a.hourFloat, myWake, mySleep) && isAwakeAt(b.hourFloat, partnerWake, partnerSleep);
    if (probeOverlap !== inOverlap) {
      return {
        inOverlap,
        myAwake,
        partnerAwake,
        minutesUntilChange: step,
        changeMyLocalTime: a.timeText,
        diffHours,
      };
    }
  }

  return {
    inOverlap,
    myAwake,
    partnerAwake,
    minutesUntilChange: 0,
    changeMyLocalTime: "",
    diffHours,
  };
}

export function computeDistanceKm(cityA: CityConfig, cityB: CityConfig): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(cityB.lat - cityA.lat);
  const dLon = toRad(cityB.lon - cityA.lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(cityA.lat)) * Math.cos(toRad(cityB.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export interface OverlapTimelineSlot {
  hour: number; // 0, 0.5, ..., 23.5 in viewer's local clock
  myAwake: boolean;
  partnerAwake: boolean;
  bothAwake: boolean;
}

export interface OverlapTimelineData {
  slots: OverlapTimelineSlot[];
  nowPercent: number;
  overlapRangesText: string;
}

function formatSlotHour(slotIndex: number): string {
  const totalMin = (slotIndex % 48) * 30;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function computeOverlapTimeline(
  now: Date,
  myTz: string,
  myWake: string,
  mySleep: string,
  partnerTz: string,
  partnerWake: string,
  partnerSleep: string
): OverlapTimelineData {
  const myInfo = getCityTimeInfo(now, myTz, "en");
  const partnerInfo = getCityTimeInfo(now, partnerTz, "en");
  const offsetDiffHours = (myInfo.offsetMinutes - partnerInfo.offsetMinutes) / 60;

  const slots: OverlapTimelineSlot[] = [];
  for (let i = 0; i < 48; i += 1) {
    const myHour = i * 0.5;
    const partnerHour = (((myHour - offsetDiffHours) % 24) + 24) % 24;
    const myAwake = isAwakeAt(myHour, myWake, mySleep);
    const partnerAwake = isAwakeAt(partnerHour, partnerWake, partnerSleep);
    slots.push({
      hour: myHour,
      myAwake,
      partnerAwake,
      bothAwake: myAwake && partnerAwake,
    });
  }

  // Merge contiguous bothAwake slots into human-readable ranges (in viewer's local clock)
  const ranges: string[] = [];
  let start: number | null = null;
  for (let i = 0; i <= 48; i += 1) {
    const active = i < 48 ? slots[i].bothAwake : false;
    if (active && start === null) {
      start = i;
    } else if (!active && start !== null) {
      ranges.push(`${formatSlotHour(start)}–${formatSlotHour(i)}`);
      start = null;
    }
  }

  return {
    slots,
    nowPercent: Math.max(0, Math.min(100, (myInfo.hourFloat / 24) * 100)),
    overlapRangesText: ranges.join(" · "),
  };
}
