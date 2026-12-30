"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, BellRing, Check, Clock, Copy, Globe, LogOut, MapPin, Search, X } from "lucide-react";
import { QUICK_CITY_PRESETS } from "@/data/presets";
import { triggerHaptic } from "@/lib/chime";
import { t } from "@/lib/i18n";
import type { AppLang, CityConfig, PartnerProfile, PartnerRole } from "@/types/weehours";

function CityPicker({
  label,
  city,
  lang,
  onSelect,
}: {
  label: string;
  city: CityConfig;
  lang: AppLang;
  onSelect: (next: CityConfig) => void;
}) {
  const text = t(lang);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CityConfig[]>([]);
  const [searching, setSearching] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSearching(true);
      try {
        const res = await fetch(
          `/api/weather?action=search&q=${encodeURIComponent(trimmed)}`,
          { signal: ctrl.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { results?: CityConfig[] };
        setResults(data.results || []);
      } catch {
        // aborted or network error
      } finally {
        setSearching(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-white/55">{label}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-semibold text-white">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">{city.name}</span>
          </p>
          <p className="text-[11px] text-white/45">{city.tz}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpenSearch((v) => !v)}
          className="min-h-[40px] shrink-0 rounded-full border border-white/12 bg-white/5 px-3 text-xs font-medium text-white/85 hover:bg-white/10"
        >
          {openSearch ? text.close : lang === "ko" ? "도시 변경" : "Change"}
        </button>
      </div>

      {openSearch && (
        <div className="mt-3 space-y-2.5 border-t border-white/8 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={text.citySearchPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-white/12 bg-black/40 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          {searching && <p className="px-1 text-xs text-white/55">{text.citySearching}</p>}

          {!searching && query.trim().length >= 2 && results.length === 0 && (
            <p className="px-1 text-xs text-white/50">{text.cityNoResult}</p>
          )}

          {results.length > 0 && (
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {results.map((item) => (
                <button
                  key={`${item.name}-${item.lat}-${item.lon}`}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    setQuery("");
                    setResults([]);
                    setOpenSearch(false);
                  }}
                  className="flex min-h-[40px] w-full items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-left text-xs text-white hover:bg-amber-400/15"
                >
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-white/50">{item.tz}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-1">
            {QUICK_CITY_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  onSelect(preset);
                  setOpenSearch(false);
                }}
                className="min-h-[34px] rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-white/75 hover:border-amber-300/50 hover:text-amber-100"
              >
                {preset.name.split(",")[0]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsModal({
  open,
  spaceCode,
  role,
  lang,
  partnerA,
  partnerB,
  pushSubscribed,
  pushBusy,
  onTogglePush,
  onClose,
  onChangeRole,
  onChangeLang,
  onSaveProfiles,
  onCopyInvite,
  onLeaveSpace,
}: {
  open: boolean;
  spaceCode: string;
  role: PartnerRole;
  lang: AppLang;
  partnerA: PartnerProfile;
  partnerB: PartnerProfile;
  pushSubscribed: boolean;
  pushBusy: boolean;
  onTogglePush: () => Promise<void>;
  onClose: () => void;
  onChangeRole: (next: PartnerRole) => void;
  onChangeLang: (next: AppLang) => void;
  onSaveProfiles: (payload: {
    nameA: string;
    nameB: string;
    cityA: CityConfig;
    cityB: CityConfig;
    wakeA: string;
    sleepA: string;
    wakeB: string;
    sleepB: string;
  }) => Promise<void>;
  onCopyInvite: () => void;
  onLeaveSpace: () => void;
}) {
  const text = t(lang);
  const [nameA, setNameA] = useState(partnerA.name);
  const [nameB, setNameB] = useState(partnerB.name);
  const [cityA, setCityA] = useState<CityConfig>(partnerA.city);
  const [cityB, setCityB] = useState<CityConfig>(partnerB.city);
  const [wakeA, setWakeA] = useState(partnerA.wakeTime);
  const [sleepA, setSleepA] = useState(partnerA.sleepTime);
  const [wakeB, setWakeB] = useState(partnerB.wakeTime);
  const [sleepB, setSleepB] = useState(partnerB.sleepTime);
  const [saving, setSaving] = useState(false);

  // Velocity-based swipe-down handle
  const [sheetY, setSheetY] = useState(0);
  const dragRef = useRef<{ y: number; ts: number } | null>(null);

  useEffect(() => {
    if (open) {
      setNameA(partnerA.name);
      setNameB(partnerB.name);
      setCityA(partnerA.city);
      setCityB(partnerB.city);
      setWakeA(partnerA.wakeTime);
      setSleepA(partnerA.sleepTime);
      setWakeB(partnerB.wakeTime);
      setSleepB(partnerB.sleepTime);
      setSheetY(0);
    }
  }, [open, partnerA, partnerB]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfiles({ nameA, nameB, cityA, cityB, wakeA, sleepA, wakeB, sleepB });
      triggerHaptic(12);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="safe-bottom max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/12 bg-[#111520] p-5 shadow-2xl transition-transform sm:rounded-3xl"
        style={{ transform: `translate3d(0, ${sheetY}px, 0)` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle for swipe-down dismiss */}
        <div
          className="mb-3 flex cursor-grab justify-center py-1"
          onTouchStart={(e) => {
            dragRef.current = { y: e.touches[0].clientY, ts: Date.now() };
          }}
          onTouchMove={(e) => {
            if (!dragRef.current) return;
            const dy = e.touches[0].clientY - dragRef.current.y;
            if (dy > 0) setSheetY(dy);
          }}
          onTouchEnd={() => {
            if (!dragRef.current) return;
            const dt = Math.max(1, Date.now() - dragRef.current.ts);
            if (sheetY > 95 || sheetY / dt > 0.55) {
              triggerHaptic(10);
              onClose();
            }
            setSheetY(0);
            dragRef.current = null;
          }}
        >
          <span className="h-1.5 w-11 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">{text.settingsTitle}</h2>
            <p className="tabular-nums text-xs text-white/50">
              {text.inviteCodeLabel}: {spaceCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={text.close}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/8 text-white/80 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invite Link + Push Toggle */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCopyInvite}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3 text-xs font-semibold text-amber-100 hover:bg-amber-400/15"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{text.shareSpace}</span>
          </button>
          <button
            type="button"
            onClick={onTogglePush}
            disabled={pushBusy}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold transition disabled:opacity-50 ${
              pushSubscribed
                ? "border-emerald-400/35 bg-emerald-400/12 text-emerald-200"
                : "border-white/12 bg-white/[0.05] text-white/85 hover:bg-white/[0.1]"
            }`}
          >
            {pushSubscribed ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
            <span>{pushSubscribed ? text.pushEnabled : text.pushEnable}</span>
          </button>
        </div>

        {/* Device Role + Language */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <p className="text-[11px] font-medium text-white/55">{text.myRoleLabel}</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {(["a", "b"] as PartnerRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeRole(r)}
                  className={`min-h-[40px] truncate rounded-xl px-2 text-xs font-semibold transition ${
                    role === r
                      ? "bg-amber-400 text-zinc-950"
                      : "bg-white/[0.05] text-white/75 hover:bg-white/[0.1]"
                  }`}
                >
                  {r === "a" ? partnerA.name : partnerB.name}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <p className="flex items-center gap-1 text-[11px] font-medium text-white/55">
              <Globe className="h-3 w-3" />
              <span>{text.languageLabel}</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {(["ko", "en"] as AppLang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => onChangeLang(l)}
                  className={`min-h-[40px] rounded-xl px-2 text-xs font-semibold transition ${
                    lang === l
                      ? "bg-sky-400 text-zinc-950"
                      : "bg-white/[0.05] text-white/75 hover:bg-white/[0.1]"
                  }`}
                >
                  {l === "ko" ? "한국어" : "English"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Names + Average Wake/Sleep Schedule + Cities */}
        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] text-white/55">
                {role === "a" ? text.nameLabelMe : text.nameLabelPartner} (A)
              </label>
              <input
                type="text"
                maxLength={24}
                value={nameA}
                onChange={(e) => setNameA(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white focus:border-amber-400/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-white/55">
                {role === "b" ? text.nameLabelMe : text.nameLabelPartner} (B)
              </label>
              <input
                type="text"
                maxLength={24}
                value={nameB}
                onChange={(e) => setNameB(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          </div>

          {/* Average Wake & Sleep Schedule for both partners */}
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
              <Clock className="h-3.5 w-3.5 text-amber-300" />
              <span>{text.scheduleTitle}</span>
            </div>
            <p className="text-[11px] text-white/50">{text.scheduleHint}</p>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <p className="mb-1.5 text-[11px] font-semibold text-amber-200">{nameA || "A"}</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] text-white/55">
                    {text.wakeTimeLabel}
                    <input
                      type="time"
                      value={wakeA}
                      onChange={(e) => setWakeA(e.target.value)}
                      className="tabular-nums mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-black/40 px-2 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                  <label className="block text-[10px] text-white/55">
                    {text.sleepTimeLabel}
                    <input
                      type="time"
                      value={sleepA}
                      onChange={(e) => setSleepA(e.target.value)}
                      className="tabular-nums mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-black/40 px-2 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <p className="mb-1.5 text-[11px] font-semibold text-sky-200">{nameB || "B"}</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] text-white/55">
                    {text.wakeTimeLabel}
                    <input
                      type="time"
                      value={wakeB}
                      onChange={(e) => setWakeB(e.target.value)}
                      className="tabular-nums mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-black/40 px-2 text-sm text-white focus:border-sky-400/60 focus:outline-none"
                    />
                  </label>
                  <label className="block text-[10px] text-white/55">
                    {text.sleepTimeLabel}
                    <input
                      type="time"
                      value={sleepB}
                      onChange={(e) => setSleepB(e.target.value)}
                      className="tabular-nums mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-black/40 px-2 text-sm text-white focus:border-sky-400/60 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <CityPicker
            label={`${nameA || "A"} · ${role === "a" ? text.cityLabelMe : text.cityLabelPartner}`}
            city={cityA}
            lang={lang}
            onSelect={setCityA}
          />
          <CityPicker
            label={`${nameB || "B"} · ${role === "b" ? text.cityLabelMe : text.cityLabelPartner}`}
            city={cityB}
            lang={lang}
            onSelect={setCityB}
          />

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>{text.saveSettings}</span>
          </button>
        </form>

        <button
          type="button"
          onClick={onLeaveSpace}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-white/10 text-xs font-medium text-white/55 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{text.leaveSpace}</span>
        </button>
      </div>
    </div>
  );
}
