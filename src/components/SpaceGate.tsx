"use client";

import { useState } from "react";
import { ArrowRight, Globe, KeyRound, PlusCircle } from "lucide-react";
import { DEFAULT_CITY_A, DEFAULT_CITY_B } from "@/data/presets";
import { t } from "@/lib/i18n";
import type { AppLang } from "@/types/weehours";

export function SpaceGate({
  lang,
  onChangeLang,
  initialCode,
  onCreateSpace,
  onJoinSpace,
  errorText,
  busy,
}: {
  lang: AppLang;
  onChangeLang: (l: AppLang) => void;
  initialCode: string;
  onCreateSpace: (payload: { nameA: string; nameB: string; pin: string }) => Promise<void>;
  onJoinSpace: (code: string, pin: string) => Promise<void>;
  errorText: string | null;
  busy: boolean;
}) {
  const text = t(lang);
  const [mode, setMode] = useState<"create" | "join">(initialCode ? "join" : "create");
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [pin, setPin] = useState("");
  const [joinCode, setJoinCode] = useState(initialCode);
  const [joinPin, setJoinPin] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateSpace({
      nameA: nameA.trim() || (lang === "ko" ? "나" : "Me"),
      nameB: nameB.trim() || (lang === "ko" ? "그녀" : "Her"),
      pin: pin.trim(),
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
        {/* Top language toggle */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onChangeLang(lang === "ko" ? "en" : "ko")}
            className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 text-xs font-medium text-white/80 hover:bg-white/10"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === "ko" ? "English" : "한국어"}</span>
          </button>
        </div>

        {/* Hero Dual Sky SVG Card */}
        <div className="relative overflow-hidden rounded-3xl border border-white/12 shadow-2xl">
          <svg
            viewBox="0 0 420 175"
            className="block aspect-[420/175] w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="gate-night" x1="0" y1="0" x2="210" y2="175" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0b1024" />
                <stop offset="100%" stopColor="#1e2d57" />
              </linearGradient>
              <linearGradient id="gate-day" x1="210" y1="0" x2="420" y2="175" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#c45c5c" />
                <stop offset="100%" stopColor="#f4a261" />
              </linearGradient>
            </defs>
            <rect width="210" height="175" fill="url(#gate-night)" />
            <rect x="210" width="210" height="175" fill="url(#gate-day)" />
            <path d="M115 44a22 22 0 1 0 18 35 18 18 0 0 1-18-35z" fill="#FEF3C7" />
            <circle cx="48" cy="36" r="2" fill="#FEF3C7" />
            <circle cx="164" cy="48" r="1.6" fill="#E0E7FF" />
            <circle cx="72" cy="96" r="1.5" fill="#FEF3C7" />
            <circle cx="318" cy="64" r="24" fill="#FFFBEB" fillOpacity="0.92" />
            <circle cx="318" cy="64" r="36" fill="#FFFBEB" fillOpacity="0.18" />
            <line x1="210" y1="0" x2="210" y2="175" stroke="#FFFFFF" strokeOpacity="0.35" strokeDasharray="4 4" />
          </svg>
          <div className="bg-[#111520] px-5 py-4">
            <h1 className="text-xl font-bold tracking-tight text-white">WeeHours</h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {text.appTagline}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-white/60">
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5">
                {DEFAULT_CITY_A.name}
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5">
                {DEFAULT_CITY_B.name}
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
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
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
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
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
