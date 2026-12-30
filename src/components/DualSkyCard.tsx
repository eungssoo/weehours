"use client";

import { Moon, Sun } from "lucide-react";
import {
  classifyWeatherCode,
  computeDistanceKm,
  computeOverlapStatus,
  formatDurationShort,
  formatWeatherSummary,
  getCityTimeInfo,
  getSkyGradient,
  isAwakeAt,
  type SkyPhase,
} from "@/lib/skyUtils";
import { t } from "@/lib/i18n";
import type { AppLang, PartnerProfile, WeatherSnapshot } from "@/types/weehours";

function SkyAtmosphereSvg({ phase, weatherCode }: { phase: SkyPhase; weatherCode?: number }) {
  const wClass = weatherCode !== undefined ? classifyWeatherCode(weatherCode) : "clear";
  const isNight = phase === "night" || phase === "dusk";
  const isRainy = wClass === "rain" || wClass === "drizzle" || wClass === "storm";
  const isCloudy = wClass === "cloudy" || wClass === "partly" || wClass === "fog" || isRainy;

  return (
    <svg
      viewBox="0 0 360 170"
      preserveAspectRatio="xMidYMid slice"
      className="sky-canvas-layer pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {isNight ? (
        <>
          <circle cx="48" cy="30" r="1.4" fill="#FEF3C7" className="animate-twinkle" />
          <circle cx="116" cy="22" r="1.1" fill="#E0E7FF" className="animate-twinkle" style={{ animationDelay: "0.7s" }} />
          <circle cx="192" cy="38" r="1.5" fill="#FEF3C7" className="animate-twinkle" style={{ animationDelay: "1.4s" }} />
          <circle cx="242" cy="24" r="1" fill="#FFFFFF" className="animate-twinkle" style={{ animationDelay: "2.1s" }} />
          <circle cx="316" cy="52" r="1.3" fill="#FEF3C7" className="animate-twinkle" style={{ animationDelay: "0.3s" }} />
          <circle cx="88" cy="64" r="1" fill="#C7D2FE" className="animate-twinkle" style={{ animationDelay: "1.9s" }} />
          <g transform="translate(278, 18)">
            <circle cx="22" cy="22" r="24" fill="#FEF3C7" fillOpacity="0.08" />
            <path
              d="M27 8a14 14 0 1 0 11 22.5A12 12 0 0 1 27 8z"
              fill="#FEF3C7"
              fillOpacity="0.92"
            />
          </g>
        </>
      ) : (
        <g transform={phase === "golden" || phase === "dawn" ? "translate(268, 52)" : "translate(276, 16)"}>
          <circle cx="26" cy="26" r="36" fill="#FFFBEB" fillOpacity="0.14" />
          <circle cx="26" cy="26" r="22" fill="#FEF3C7" fillOpacity="0.28" />
          <circle cx="26" cy="26" r="13" fill="#FFFBEB" fillOpacity="0.92" />
        </g>
      )}

      {isCloudy && (
        <g fill="#FFFFFF" fillOpacity={isNight ? 0.1 : 0.22}>
          <path d="M22 132h78a14 14 0 0 0-2-27.8A20 20 0 0 0 60 100a15 15 0 0 0-38 32z" />
          <path d="M210 124h110a16 16 0 0 0-3-31.6A24 24 0 0 0 272 86a18 18 0 0 0-62 38z" />
        </g>
      )}

      {isRainy && (
        <g stroke="#BAE6FD" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.55">
          {[42, 92, 148, 206, 262, 312].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1="26"
              x2={x - 7}
              y2="42"
              className="animate-rain"
              style={{ animationDelay: `${idx * 0.22}s` }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

function SkyHalf({
  profile,
  now,
  weather,
  lang,
  isSelf,
  onTapSchedule,
}: {
  profile: PartnerProfile;
  now: Date;
  weather: WeatherSnapshot | null;
  lang: AppLang;
  isSelf: boolean;
  onTapSchedule?: () => void;
}) {
  const timeInfo = getCityTimeInfo(now, profile.city.tz, lang);
  const bg = getSkyGradient(timeInfo.phase, weather?.weatherCode);
  const shortCity = profile.city.name.split(",")[0];
  const subCity = profile.city.name.split(",").slice(1).join(",").trim();
  const awakeNow = isAwakeAt(timeInfo.hourFloat, profile.wakeTime, profile.sleepTime);

  return (
    <div
      className="relative flex min-h-[168px] flex-1 flex-col justify-between overflow-hidden p-4 sm:min-h-[206px] sm:p-5"
      style={{ background: bg }}
    >
      <SkyAtmosphereSvg phase={timeInfo.phase} weatherCode={weather?.weatherCode} />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-black/35 px-2.5 py-0.5 text-xs font-medium text-white/95">
              {profile.name}
              {isSelf ? (lang === "ko" ? " · 나" : " · You") : ""}
            </span>
          </div>
          <h2 className="mt-1.5 truncate text-base font-semibold tracking-tight text-white drop-shadow-sm sm:text-lg">
            {shortCity}
          </h2>
          {subCity && <p className="truncate text-xs text-white/75">{subCity}</p>}
        </div>

        <button
          type="button"
          onClick={onTapSchedule}
          className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-medium text-white/90 transition hover:bg-black/50 active:scale-95"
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

      <div className="relative z-10 mt-4 flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="tabular-nums text-4xl font-semibold tracking-tight text-white drop-shadow sm:text-5xl">
            {timeInfo.timeText}
          </span>
          <span className="tabular-nums text-sm font-medium text-white/70">
            :{timeInfo.secondsText}
          </span>
        </div>

        <div className="text-right">
          <p className="text-xs font-medium text-white/95">
            {formatWeatherSummary(weather, lang)}
          </p>
          <p className="text-[11px] text-white/75">{timeInfo.dayLabel}</p>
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
    <section className="relative overflow-hidden rounded-3xl border border-white/12 shadow-2xl shadow-black/40">
      <div className="flex flex-col divide-y divide-white/15 sm:flex-row sm:divide-x sm:divide-y-0">
        <SkyHalf
          profile={me}
          now={now}
          weather={weatherMe}
          lang={lang}
          isSelf={true}
          onTapSchedule={onOpenSchedule}
        />
        <SkyHalf
          profile={partner}
          now={now}
          weather={weatherPartner}
          lang={lang}
          isSelf={false}
          onTapSchedule={onOpenSchedule}
        />
      </div>

      {/* Horizon Bridge Strip based on both partners' custom wake/sleep times */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0d111a] px-4 py-3 text-xs">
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
    </section>
  );
}
