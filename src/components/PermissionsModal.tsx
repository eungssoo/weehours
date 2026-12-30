"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Mic, ShieldCheck } from "lucide-react";
import { triggerHaptic } from "@/lib/chime";
import { t } from "@/lib/i18n";
import { isIosNonStandalone } from "@/lib/pushClient";
import type { AppLang } from "@/types/weehours";

export function PermissionsModal({
  open,
  lang,
  pushSubscribed,
  onEnablePush,
  onDone,
}: {
  open: boolean;
  lang: AppLang;
  pushSubscribed: boolean;
  onEnablePush: () => Promise<boolean>;
  onDone: () => void;
}) {
  const text = t(lang);
  const [micGranted, setMicGranted] = useState(false);
  const [pushDone, setPushDone] = useState(pushSubscribed);
  const [busy, setBusy] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    setPushDone(pushSubscribed);
  }, [pushSubscribed]);

  useEffect(() => {
    if (!open) return;
    setIosHint(isIosNonStandalone());
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((res) => {
          if (res.state === "granted") setMicGranted(true);
        })
        .catch(() => {});
    }
  }, [open]);

  if (!open) return null;

  const requestMic = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((tr) => tr.stop());
      setMicGranted(true);
      return true;
    } catch {
      return false;
    }
  };

  const handleAllowAll = async () => {
    setBusy(true);
    try {
      if (!pushDone && !iosHint) {
        const ok = await onEnablePush();
        if (ok) setPushDone(true);
      }
      if (!micGranted) {
        await requestMic();
      }
      triggerHaptic(14);
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        className="card-rise safe-bottom w-full max-w-md overflow-hidden rounded-3xl border border-white/12 bg-[#111520] p-5 shadow-2xl"
      >
        {/* Bespoke SVG Permission Graphic (zero emojis) */}
        <div className="flex justify-center">
          <svg width="120" height="72" viewBox="0 0 120 72" fill="none" aria-hidden="true">
            <rect x="10" y="10" width="44" height="48" rx="14" fill="#1A2236" stroke="#F4A261" strokeOpacity="0.45" />
            <circle cx="32" cy="34" r="10" fill="#F4A261" fillOpacity="0.2" stroke="#F4A261" strokeWidth="2" />
            <path d="M32 28v6l4 2" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
            <rect x="66" y="14" width="44" height="48" rx="14" fill="#1A2236" stroke="#7CB7E8" strokeOpacity="0.45" />
            <rect x="78" y="34" width="3.5" height="8" rx="1.75" fill="#7CB7E8" />
            <rect x="86" y="28" width="3.5" height="20" rx="1.75" fill="#7CB7E8" />
            <rect x="94" y="32" width="3.5" height="12" rx="1.75" fill="#7CB7E8" />
            <path d="M54 36h12" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2" strokeDasharray="3 3" />
          </svg>
        </div>

        <div className="mt-3 text-center">
          <h2 className="text-base font-bold text-white">{text.permTitle}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {text.permSubtitle}
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">{text.permNotifyTitle}</p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                {iosHint ? text.pushIosHint : text.permNotifyDesc}
              </p>
            </div>
            {pushDone && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
              <Mic className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">{text.permMicTitle}</p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                {text.permMicDesc}
              </p>
            </div>
            {micGranted && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleAllowAll}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{text.permAllowAll}</span>
          </button>

          <button
            type="button"
            onClick={onDone}
            className="min-h-[42px] w-full rounded-2xl text-xs font-medium text-white/55 hover:text-white"
          >
            {text.permLater}
          </button>
        </div>
      </div>
    </div>
  );
}
