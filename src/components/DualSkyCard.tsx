"use client";

import { Moon, Sun, Sunrise, Sunset, Wind } from "lucide-react";
import {
  classifyWeatherCode,
  computeDistanceKm,
  computeOverlapStatus,
  computeOverlapTimeline,
  formatDurationShort,
  formatSolarClock,
  getCityTimeInfo,
  getSkyGradient,
  isAwakeAt,
  type SkyPhase,
} from "@/lib/skyUtils";
import { t, WEATHER_LABELS } from "@/lib/i18n";
import type { AppLang, PartnerProfile, WeatherSnapshot } from "@/types/weehours";

const NIGHT_STARS = [
  { cx: 36, cy: 28, r: 1.5, fill: "#FEF3C7", delay: "0s" },
  { cx: 82, cy: 48, r: 1.1, fill: "#E0E7FF", delay: "0.9s" },
  { cx: 124, cy: 22, r: 1.6, fill: "#FFFFFF", delay: "1.6s" },
  { cx: 168, cy: 56, r: 1.1, fill: "#FEF3C7", delay: "0.4s" },
  { cx: 212, cy: 30, r: 1.4, fill: "#E0E7FF", delay: "2.1s" },
  { cx: 256, cy: 44, r: 1.0, fill: "#FFFFFF", delay: "1.1s" },
  { cx: 344, cy: 34, r: 1.5, fill: "#FEF3C7", delay: "0.6s" },
  { cx: 372, cy: 78, r: 1.2, fill: "#C7D2FE", delay: "1.8s" },
  { cx: 58, cy: 96, r: 1.0, fill: "#E0E7FF", delay: "2.5s" },
  { cx: 146, cy: 88, r: 1.3, fill: "#FEF3C7", delay: "1.3s" },
  { cx: 238, cy: 92, r: 1.1, fill: "#FFFFFF", delay: "0.2s" },
  { cx: 288, cy: 112, r: 1.0, fill: "#C7D2FE", delay: "2.0s" },
  { cx: 190, cy: 126, r: 0.9, fill: "#FEF3C7", delay: "1.5s" },
];

const RAIN_STREAKS = [
  { x: 34, y: 12, len: 22, delay: "0s", dur: "1.05s" },
  { x: 68, y: 24, len: 26, delay: "0.35s", dur: "0.95s" },
  { x: 102, y: 10, len: 20, delay: "0.7s", dur: "1.15s" },
  { x: 138, y: 28, len: 25, delay: "0.18s", dur: "1.0s" },
  { x: 174, y: 14, len: 22, delay: "0.55s", dur: "1.2s" },
  { x: 210, y: 20, len: 28, delay: "0.85s", dur: "0.92s" },
  { x: 246, y: 12, len: 21, delay: "0.25s", dur: "1.12s" },
  { x: 282, y: 26, len: 25, delay: "0.62s", dur: "0.98s" },
  { x: 318, y: 16, len: 23, delay: "0.12s", dur: "1.08s" },
  { x: 354, y: 22, len: 26, delay: "0.48s", dur: "0.96s" },
  { x: 386, y: 14, len: 20, delay: "0.8s", dur: "1.15s" },
  { x: 120, y: 42, len: 18, delay: "0.42s", dur: "1.25s" },
  { x: 264, y: 38, len: 19, delay: "0.92s", dur: "1.22s" },
];

const SNOW_FLAKES = [
  { cx: 40, cy: 14, r: 2.2, delay: "0s", dur: "4.6s" },
  { cx: 88, cy: 20, r: 1.7, delay: "1.2s", dur: "5.2s" },
  { cx: 136, cy: 10, r: 2.4, delay: "2.4s", dur: "4.4s" },
  { cx: 184, cy: 24, r: 1.8, delay: "0.7s", dur: "5.6s" },
  { cx: 232, cy: 12, r: 2.1, delay: "3.1s", dur: "4.8s" },
  { cx: 280, cy: 18, r: 1.6, delay: "1.7s", dur: "5.1s" },
  { cx: 328, cy: 14, r: 2.3, delay: "2.8s", dur: "4.5s" },
  { cx: 368, cy: 22, r: 1.9, delay: "0.4s", dur: "5.4s" },
  { cx: 64, cy: 36, r: 1.5, delay: "3.6s", dur: "5.8s" },
  { cx: 208, cy: 32, r: 2.0, delay: "2.0s", dur: "4.9s" },
  { cx: 304, cy: 34, r: 1.6, delay: "4.0s", dur: "5.5s" },
];

function SkyAtmosphereSvg({
  idPrefix,
  phase,
  weatherCode,
  windSpeed,
}: {
  idPrefix: string;
  phase: SkyPhase;
  weatherCode?: number;
  windSpeed?: number;
}) {
  const wClass = weatherCode !== undefined ? classifyWeatherCode(weatherCode) : "clear";
  const isNight = phase === "night" || phase === "dusk";
  const isRainy = wClass === "rain" || wClass === "drizzle" || wClass === "storm";
  const isSnowy = wClass === "snow";
  const isFoggy = wClass === "fog";
  const isStorm = wClass === "storm";
  const isHeavyCloud = wClass === "cloudy" || isRainy || isSnowy || isFoggy;
  const isPartlyCloud = wClass === "partly";

  // Subtle wind-driven cloud speed (faster when windy, calm when gentle)
  const windFactor = windSpeed !== undefined ? Math.max(0.65, Math.min(1.45, 22 / Math.max(8, windSpeed))) : 1;
  const fastCloudDur = `${(14 * windFactor).toFixed(1)}s`;
  const slowCloudDur = `${(21 * windFactor).toFixed(1)}s`;

  const glowId = `${idPrefix}-glow`;
  const auroraId = `${idPrefix}-aurora`;
  const meteorId = `${idPrefix}-meteor`;

  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMid slice"
      className="sky-canvas-layer pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isNight ? "#E0E7FF" : "#FFFBEB"} stopOpacity={isNight ? "0.28" : "0.45"} />
          <stop offset="55%" stopColor={isNight ? "#93C5FD" : "#FDE68A"} stopOpacity={isNight ? "0.1" : "0.16"} />
          <stop offset="100%" stopColor={isNight ? "#93C5FD" : "#FDE68A"} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={auroraId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
          <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="68%" stopColor="#A78BFA" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={meteorId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {isNight ? (
        <>
          {/* Soft Night Aurora / Twilight Ribbon */}
          <path
            d="M-30 112 Q 95 62, 215 96 T 430 82 L 430 142 Q 290 118, 190 146 T -30 140 Z"
            fill={`url(#${auroraId})`}
            className="animate-aurora"
          />

          {/* Twinkling Starfield */}
          {NIGHT_STARS.map((star, idx) => (
            <circle
              key={idx}
              cx={star.cx}
              cy={star.cy}
              r={star.r}
              fill={star.fill}
              className="animate-twinkle"
              style={{ animationDelay: star.delay }}
            />
          ))}

          {/* Occasional Delicate Shooting Star */}
          {!isHeavyCloud && (
            <line
              x1="330"
              y1="24"
              x2="372"
              y2="4"
              stroke={`url(#${meteorId})`}
              strokeWidth="1.6"
              strokeLinecap="round"
              className="animate-shooting-star"
              style={{ animationDelay: idPrefix === "me" ? "1.2s" : "5.4s" }}
            />
          )}

          {/* Floating Crescent Moon + Breathing Halo */}
          <g transform="translate(274, 24)" className="animate-celestial-float">
            <circle cx="38" cy="38" r="54" fill={`url(#${glowId})`} className="animate-sun-breathe" />
            <circle cx="38" cy="38" r="28" fill="#FEF3C7" fillOpacity="0.1" />
            <path
              d="M44 16a21 21 0 1 0 17 33.5A17.5 17.5 0 0 1 44 16z"
              fill="#FEF3C7"
              fillOpacity="0.94"
            />
          </g>
        </>
      ) : (
        <>
          {/* Living Sun with Breathing Halo & Rotating Rays */}
          <g
            transform={
              phase === "golden" || phase === "dawn"
                ? "translate(260, 74)"
                : "translate(268, 20)"
            }
            className="animate-celestial-float"
          >
            <circle cx="42" cy="42" r="76" fill={`url(#${glowId})`} className="animate-sun-breathe" />
            <g className="animate-sun-spin" stroke="#FFFBEB" strokeOpacity="0.28" strokeWidth="1.5" strokeLinecap="round">
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                <line
                  key={deg}
                  x1="42"
                  y1="10"
                  x2="42"
                  y2="18"
                  transform={`rotate(${deg} 42 42)`}
                />
              ))}
            </g>
            <circle cx="42" cy="42" r="29" fill="#FEF3C7" fillOpacity="0.26" className="animate-sun-breathe" />
            <circle cx="42" cy="42" r="18" fill="#FFFBEB" fillOpacity="0.95" />
          </g>

          {/* Subtle High-Altitude Cirrus Wisps even on Clear Skies so the sky visibly moves */}
          <g
            className="animate-cloud-drift-slow"
            style={{ animationDuration: slowCloudDur }}
            fill="#FFFFFF"
            fillOpacity={isHeavyCloud ? 0.16 : 0.11}
          >
            <path d="M12 88c24-10 62-12 96-4 18 4 38 2 52 10-34 5-102 6-148-6z" />
            <path d="M210 132c28-9 72-10 110-2 16 3 32 2 44 8-32 4-112 5-154-6z" />
          </g>
        </>
      )}

      {/* Drifting Multi-Depth Clouds (Partly / Cloudy / Rain / Snow / Fog) */}
      {(isPartlyCloud || isHeavyCloud) && (
        <>
          {/* Back cloud layer */}
          <g
            className="animate-cloud-drift-slow"
            style={{ animationDuration: slowCloudDur }}
            fill="#FFFFFF"
            fillOpacity={isNight ? 0.1 : isHeavyCloud ? 0.24 : 0.18}
          >
            <path d="M-10 144h128a18 18 0 0 0-3-35.6A26 26 0 0 0 66 96a20 20 0 0 0-76 48z" />
            <path d="M236 126h142a18 18 0 0 0-4-35.4A28 28 0 0 0 320 76a22 22 0 0 0-84 50z" />
          </g>

          {/* Front cloud layer */}
          <g
            className="animate-cloud-drift"
            style={{ animationDuration: fastCloudDur }}
            fill="#FFFFFF"
            fillOpacity={isNight ? 0.13 : isHeavyCloud ? 0.3 : 0.22}
          >
            <path d="M98 168h154a20 20 0 0 0-4-39.4A30 30 0 0 0 190 112a24 24 0 0 0-92 56z" />
            {isHeavyCloud && (
              <path d="M-24 184h148a18 18 0 0 0-3-35A26 26 0 0 0 70 134a20 20 0 0 0-94 50z" />
            )}
          </g>
        </>
      )}

      {/* Soft Mist Bands when Foggy */}
      {isFoggy && (
        <g
          className="animate-cloud-drift-slow"
          style={{ animationDuration: "18s" }}
          fill="#E2E8F0"
          fillOpacity="0.16"
        >
          <rect x="-40" y="152" width="480" height="18" rx="9" />
          <rect x="-20" y="184" width="460" height="22" rx="11" />
        </g>
      )}

      {/* Animated Rain Streaks */}
      {isRainy && (
        <g stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.65">
          {RAIN_STREAKS.map((drop, idx) => (
            <line
              key={idx}
              x1={drop.x}
              y1={drop.y}
              x2={drop.x - 8}
              y2={drop.y + drop.len}
              className="animate-rain"
              style={{ animationDelay: drop.delay, animationDuration: drop.dur }}
            />
          ))}
        </g>
      )}

      {/* Subtle Distant Storm Lightning Flash */}
      {isStorm && (
        <rect
          x="0"
          y="0"
          width="400"
          height="260"
          fill="#E0F2FE"
          className="animate-storm-flash"
        />
      )}

      {/* Drifting Snowflakes */}
      {isSnowy && (
        <g fill="#F8FAFC" fillOpacity="0.88">
          {SNOW_FLAKES.map((flake, idx) => (
            <circle
              key={idx}
              cx={flake.cx}
              cy={flake.cy}
              r={flake.r}
              className="animate-snow"
              style={{ animationDelay: flake.delay, animationDuration: flake.dur }}
            />
          ))}
        </g>
      )}

      {/* Soft Horizon Landscape Silhouette for Spatial Depth */}
      <path
        d="M0 228 Q 85 202, 175 220 T 400 212 L 400 260 L 0 260 Z"
        fill="#070A12"
        fillOpacity={isNight ? "0.42" : "0.24"}
      />
      <path
        d="M0 242 Q 110 222, 240 236 T 400 228 L 400 260 L 0 260 Z"
        fill="#05070D"
        fillOpacity={isNight ? "0.52" : "0.3"}
      />
    </svg>
  );
}

function SkyHalf({
  idPrefix,
  profile,
  now,
  weather,
  lang,
  isSelf,
  onTapSchedule,
}: {
  idPrefix: string;
  profile: PartnerProfile;
  now: Date;
  weather: WeatherSnapshot | null;
  lang: AppLang;
  isSelf: boolean;
  onTapSchedule?: () => void;
}) {
  const timeInfo = getCityTimeInfo(
    now,
    profile.city.tz,
    lang,
    weather?.sunrise,
    weather?.sunset
  );
  const bg = getSkyGradient(timeInfo.phase, weather?.weatherCode);
  const shortCity = profile.city.name.split(",")[0];
  const subCity = profile.city.name.split(",").slice(1).join(",").trim();
  const awakeNow = isAwakeAt(timeInfo.hourFloat, profile.wakeTime, profile.sleepTime);

  const weatherKey = weather ? classifyWeatherCode(weather.weatherCode) : null;
  const conditionText = weatherKey
    ? WEATHER_LABELS[weatherKey][lang]
    : lang === "ko"
      ? "날씨 확인 중"
      : "Checking sky";
  const tempText = weather ? `${Math.round(weather.temperature)}°` : "--°";
  const windText =
    weather && Number.isFinite(weather.windSpeed)
      ? `${Math.round(weather.windSpeed)} km/h`
      : null;
  const sunriseText = formatSolarClock(weather?.sunrise);
  const sunsetText = formatSolarClock(weather?.sunset);

  return (
    <div
      className="relative flex min-h-[248px] flex-1 flex-col justify-between overflow-hidden p-5 sm:min-h-[316px] sm:p-6"
      style={{ background: bg }}
    >
      <SkyAtmosphereSvg
        idPrefix={idPrefix}
        phase={timeInfo.phase}
        weatherCode={weather?.weatherCode}
        windSpeed={weather?.windSpeed}
      />

      {/* Subtle bottom scrim so bright daylight/sunset text stays effortlessly crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/50 via-black/18 to-transparent"
      />

      {/* Top Row: Partner + City + Schedule Pill */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-black/35 px-2.5 py-0.5 text-xs font-medium text-white/95 backdrop-blur-xs">
              {profile.name}
              {isSelf ? (lang === "ko" ? " · 나" : " · You") : ""}
            </span>
          </div>
          <h2 className="mt-2 truncate text-xl font-bold tracking-tight text-white drop-shadow-sm sm:text-2xl">
            {shortCity}
          </h2>
          {subCity && <p className="truncate text-xs text-white/80 drop-shadow-xs">{subCity}</p>}
        </div>

        <button
          type="button"
          onClick={onTapSchedule}
          className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-xs transition hover:bg-black/50 active:scale-95"
          title={lang === "ko" ? "기상·취침 시간 변경" : "Edit wake & sleep schedule"}
        >
          {awakeNow ? (
            <Sun className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-indigo-200" />
          )}
          <span className="tabular-nums">
            {profile.wakeTime}–{profile.sleepTime}
          </span>
        </button>
      </div>

      {/* Bottom Row: Large Live Clock + Prominent Live Temperature, Wind & Solar Clocks */}
      <div className="relative z-10 mt-10 flex items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="tabular-nums text-[44px] font-semibold leading-none tracking-tight text-white drop-shadow sm:text-[54px]">
              {timeInfo.timeText}
            </span>
            <span className="tabular-nums text-sm font-medium text-white/75">
              :{timeInfo.secondsText}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-white/80">{timeInfo.dayLabel}</p>
          {sunriseText && sunsetText && (
            <div className="tabular-nums mt-1.5 flex items-center gap-2.5 text-[10px] font-medium text-white/75">
              <span className="inline-flex items-center gap-1">
                <Sunrise className="h-3 w-3 text-amber-200" />
                {sunriseText}
              </span>
              <span className="inline-flex items-center gap-1">
                <Sunset className="h-3 w-3 text-orange-300" />
                {sunsetText}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col items-end text-right">
          <span className="tabular-nums text-3xl font-semibold leading-none tracking-tight text-white drop-shadow sm:text-4xl">
            {tempText}
          </span>
          <p className="mt-1 text-xs font-semibold text-white/95">{conditionText}</p>
          {windText && (
            <span className="tabular-nums mt-1 inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium text-white/80">
              <Wind className="h-2.5 w-2.5 text-sky-200" />
              {windText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function DualSkyCard({
  me,
  partner,
  weatherMe,
  weatherPartner,
  now,
  lang,
  onOpenSchedule,
}: {
  me: PartnerProfile;
  partner: PartnerProfile;
  weatherMe: WeatherSnapshot | null;
  weatherPartner: WeatherSnapshot | null;
  now: Date;
  lang: AppLang;
  onOpenSchedule: () => void;
}) {
  const text = t(lang);
  const overlap = computeOverlapStatus(
    now,
    me.city.tz,
    me.wakeTime,
    me.sleepTime,
    partner.city.tz,
    partner.wakeTime,
    partner.sleepTime
  );
  const timeline = computeOverlapTimeline(
    now,
    me.city.tz,
    me.wakeTime,
    me.sleepTime,
    partner.city.tz,
    partner.wakeTime,
    partner.sleepTime
  );
  const absDiff = Math.abs(overlap.diffHours);
  const distanceKm = computeDistanceKm(me.city, partner.city);
  const durationLabel = formatDurationShort(overlap.minutesUntilChange, lang);

  let statusSentence = "";
  if (overlap.inOverlap) {
    statusSentence =
      lang === "ko"
        ? overlap.changeMyLocalTime
          ? `지금 둘 다 깨어있어요 · ${overlap.changeMyLocalTime}까지 통화하기 좋아요`
          : "지금 둘 다 깨어있어요"
        : overlap.changeMyLocalTime
          ? `Both awake now · good window until ${overlap.changeMyLocalTime}`
          : "Both awake right now";
  } else if (!overlap.myAwake && overlap.partnerAwake) {
    statusSentence =
      lang === "ko"
        ? `내 취침 시간 · ${overlap.changeMyLocalTime} 기상 후 함께 깨어있어요 (${durationLabel} 뒤)`
        : `Your sleep hours · both awake at ${overlap.changeMyLocalTime} (in ${durationLabel})`;
  } else if (overlap.myAwake && !overlap.partnerAwake) {
    statusSentence =
      lang === "ko"
        ? `${partner.name}님 취침 시간 · 내 시계 ${overlap.changeMyLocalTime}부터 둘 다 깨어있어요 (${durationLabel} 뒤)`
        : `${partner.name}'s sleep hours · both awake at ${overlap.changeMyLocalTime} (in ${durationLabel})`;
  } else {
    statusSentence =
      lang === "ko"
        ? `둘 다 취침 시간 · ${overlap.changeMyLocalTime}부터 함께 깨어있어요`
        : `Quiet hours for both · awake from ${overlap.changeMyLocalTime}`;
  }

  const diffBadge = absDiff === 0 ? text.sameTime : `${absDiff}${text.hoursDiffSuffix}`;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/14 shadow-2xl shadow-black/50">
      <div className="flex flex-col divide-y divide-white/15 sm:flex-row sm:divide-x sm:divide-y-0">
        <SkyHalf
          idPrefix="me"
          profile={me}
          now={now}
          weather={weatherMe}
          lang={lang}
          isSelf={true}
          onTapSchedule={onOpenSchedule}
        />
        <SkyHalf
          idPrefix="partner"
          profile={partner}
          now={now}
          weather={weatherPartner}
          lang={lang}
          isSelf={false}
          onTapSchedule={onOpenSchedule}
        />
      </div>

      {/* Horizon Bridge Strip + 24-Hour Shared-Awake Timeline Bar */}
      <div className="space-y-3 bg-[#0d111a] px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                overlap.inOverlap
                  ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                  : "bg-sky-400/70"
              }`}
            />
            <span className="tabular-nums font-medium leading-snug text-white/90">
              {statusSentence}
            </span>
          </div>

          <div className="tabular-nums flex items-center gap-2 text-[11px] text-white/60">
            <span className="rounded-full bg-white/8 px-2.5 py-0.5 font-medium text-amber-200/90">
              {diffBadge}
            </span>
            <span>{distanceKm.toLocaleString()} km</span>
          </div>
        </div>

        {/* 24h Shared-Awake Overlap Bar (viewer's local clock) */}
        <div className="border-t border-white/8 pt-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px]">
            <span className="font-medium text-white/65">
              {lang === "ko" ? "24시간 겹침 타임라인 (내 시계)" : "24h overlap timeline (your clock)"}
            </span>
            {timeline.overlapRangesText && (
              <span className="tabular-nums font-semibold text-amber-200">
                {lang === "ko" ? "함께 깨어있는 구간" : "Golden window"} ·{" "}
                {timeline.overlapRangesText}
              </span>
            )}
          </div>

          <div className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
            {timeline.slots.map((slot, idx) => (
              <span
                key={idx}
                className={`h-full flex-1 ${
                  slot.bothAwake
                    ? "bg-amber-400/90"
                    : slot.myAwake
                      ? "bg-white/22"
                      : slot.partnerAwake
                        ? "bg-sky-400/35"
                        : "bg-transparent"
                }`}
              />
            ))}
            {/* Current local time marker */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
              style={{ left: `${timeline.nowPercent}%` }}
            />
          </div>

          <div className="tabular-nums mt-1.5 flex items-center justify-between text-[10px] text-white/40">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] text-white/55">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              {lang === "ko" ? "둘 다 깨어있음" : "Both awake"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-white/35" />
              {me.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-400/60" />
              {partner.name}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
