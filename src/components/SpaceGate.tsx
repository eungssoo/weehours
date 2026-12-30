"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock, Download, Globe, KeyRound, PlusCircle } from "lucide-react";
import { DEFAULT_CITY_A, DEFAULT_CITY_B } from "@/data/presets";
import { t } from "@/lib/i18n";
import { getCityTimeInfo, getSkyGradient } from "@/lib/skyUtils";
import type { AppLang } from "@/types/weehours";

export function SpaceGate({
  lang,
  onChangeLang,
  initialCode,
  onCreateSpace,
  onJoinSpace,
  errorText,
  busy,
  showInstall,
  onOpenInstall,
}: {
  lang: AppLang;
  onChangeLang: (l: AppLang) => void;
  initialCode: string;
  onCreateSpace: (payload: {
    nameA: string;
    nameB: string;
    pin: string;
    wakeA: string;
    sleepA: string;
  }) => Promise<void>;
  onJoinSpace: (code: string, pin: string) => Promise<void>;
  errorText: string | null;
  busy: boolean;
  showInstall?: boolean;
  onOpenInstall?: () => void;
}) {
  const text = t(lang);
  const [mode, setMode] = useState<"create" | "join">(initialCode ? "join" : "create");
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [wakeA, setWakeA] = useState("07:30");
  const [sleepA, setSleepA] = useState("23:30");
  const [pin, setPin] = useState("");
  const [joinCode, setJoinCode] = useState(initialCode);
  const [joinPin, setJoinPin] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const previewA = getCityTimeInfo(now, DEFAULT_CITY_A.tz, lang);
  const previewB = getCityTimeInfo(now, DEFAULT_CITY_B.tz, lang);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateSpace({
      nameA: nameA.trim() || (lang === "ko" ? "나" : "Me"),
      nameB: nameB.trim() || (lang === "ko" ? "그녀" : "Her"),
      pin: pin.trim(),
      wakeA,
      sleepA,
    });
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await onJoinSpace(joinCode.trim().toUpperCase(), joinPin.trim());
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-end gap-2">
          {showInstall && onOpenInstall && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/12 px-3.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === "ko" ? "앱 설치" : "Install"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeLang(lang === "ko" ? "en" : "ko")}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-white/85 hover:bg-white/10"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === "ko" ? "English" : "한국어"}</span>
          </button>
        </div>

        {/* Phase A: Live Show-Don't-Tell Dual Sky Preview Hero */}
        <div className="overflow-hidden rounded-3xl border border-white/12 shadow-2xl">
          <div className="grid grid-cols-2 divide-x divide-white/15">
            <div
              className="flex min-h-[132px] flex-col justify-between p-4"
              style={{ background: getSkyGradient(previewA.phase) }}
            >
              <span className="text-[11px] font-medium text-white/80">Kangaroo Point</span>
              <div>
                <p className="tabular-nums text-2xl font-bold text-white">{previewA.timeText}</p>
                <p className="text-[10px] text-white/70">{previewA.dayLabel}</p>
              </div>
            </div>
            <div
              className="flex min-h-[132px] flex-col justify-between p-4"
              style={{ background: getSkyGradient(previewB.phase) }}
            >
              <span className="text-[11px] font-medium text-white/80">Motherwell</span>
              <div>
                <p className="tabular-nums text-2xl font-bold text-white">{previewB.timeText}</p>
                <p className="text-[10px] text-white/70">{previewB.dayLabel}</p>
              </div>
            </div>
          </div>

          <div className="bg-[#111520] px-5 py-4">
            <h1 className="text-xl font-bold tracking-tight text-white">WeeHours</h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {text.appTagline}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-white/70">
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5">
                {lang === "ko" ? "설치 없이 바로 시작" : "Instant private space"}
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5">
                {lang === "ko" ? "한/영 독립 UI" : "KO / EN ready"}
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5">
                {lang === "ko" ? "광고 없음" : "Zero ads"}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Switcher + Form */}
        <div className="surface-card rounded-3xl p-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/30 p-1">
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
                mode === "create"
                  ? "bg-amber-400 text-zinc-950"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>{text.createNewSpace}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("join")}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
                mode === "join"
                  ? "bg-sky-400 text-zinc-950"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{text.joinExistingSpace}</span>
            </button>
          </div>

          {errorText && (
            <p className="mt-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {errorText}
            </p>
          )}

          {mode === "create" ? (
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  maxLength={24}
                  value={nameA}
                  onChange={(e) => setNameA(e.target.value)}
                  placeholder={text.yourNamePlaceholder}
                  className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={24}
                  value={nameB}
                  onChange={(e) => setNameB(e.target.value)}
                  placeholder={text.partnerNamePlaceholder}
                  className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
                />
              </div>

              {/* Average Wake / Bedtime on Entry */}
              <div className="rounded-2xl border border-white/8 bg-black/20 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
                  <Clock className="h-3.5 w-3.5 text-amber-300" />
                  <span>{text.scheduleTitle}</span>
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  <label className="block text-[11px] text-white/55">
                    {text.wakeTimeLabel}
                    <input
                      type="time"
                      value={wakeA}
                      onChange={(e) => setWakeA(e.target.value)}
                      className="tabular-nums mt-1 min-h-[42px] w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                  <label className="block text-[11px] text-white/55">
                    {text.sleepTimeLabel}
                    <input
                      type="time"
                      value={sleepA}
                      onChange={(e) => setSleepA(e.target.value)}
                      className="tabular-nums mt-1 min-h-[42px] w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={text.optionalPinPlaceholder}
                className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-50"
              >
                <span>{text.createBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoin} className="mt-4 space-y-3">
              <input
                type="text"
                maxLength={12}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder={text.spaceCodePlaceholder}
                className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 font-mono text-sm uppercase tracking-wider text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={joinPin}
                onChange={(e) => setJoinPin(e.target.value)}
                placeholder={text.optionalPinPlaceholder}
                className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!joinCode.trim() || busy}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 text-sm font-semibold text-zinc-950 transition hover:bg-sky-300 active:scale-[0.98] disabled:opacity-50"
              >
                <span>{text.joinBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
