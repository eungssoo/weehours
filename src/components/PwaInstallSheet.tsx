"use client";

import { useEffect } from "react";
import { Download, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { pushBackHandler } from "@/lib/backStack";
import { triggerHaptic } from "@/lib/chime";
import type { AppLang } from "@/types/weehours";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallSheet({
  open,
  lang,
  isIos,
  canNativePrompt,
  onTriggerNativeInstall,
  onClose,
}: {
  open: boolean;
  lang: AppLang;
  isIos: boolean;
  canNativePrompt: boolean;
  onTriggerNativeInstall: () => Promise<void>;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.modalOpen = "true";
    const remove = pushBackHandler("pwa-install-sheet", () => {
      onClose();
      return true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      delete document.documentElement.dataset.modalOpen;
      remove();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isKo = lang === "ko";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="card-rise safe-bottom w-full max-w-md rounded-3xl border border-white/12 bg-[#111520] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="WeeHours" className="h-12 w-12 rounded-2xl shadow-lg" />
            <div>
              <h2 className="text-base font-bold text-white">
                {isKo ? "WeeHours 앱으로 설치하기" : "Install WeeHours"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {isKo
                  ? "홈 화면에 추가하면 주소창 없이 전체 화면 + 푸시 알림으로 쓸 수 있어요."
                  : "Add to your Home Screen for full-screen view and signal push alerts."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isKo ? "닫기" : "Close"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/8 text-white/75 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canNativePrompt ? (
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={async () => {
                triggerHaptic(14);
                await onTriggerNativeInstall();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span>{isKo ? "지금 홈 화면에 설치" : "Install app now"}</span>
            </button>
          </div>
        ) : isIos ? (
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
                <Share className="h-5 w-5" />
              </div>
              <div className="text-xs leading-relaxed text-white/90">
                <span className="font-semibold text-sky-200">1. </span>
                {isKo
                  ? "Safari 하단(또는 주소창 옆)의 공유 버튼을 누르세요."
                  : "Tap the Share button at the bottom of Safari."}
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                <PlusSquare className="h-5 w-5" />
              </div>
              <div className="text-xs leading-relaxed text-white/90">
                <span className="font-semibold text-amber-200">2. </span>
                {isKo
                  ? "'홈 화면에 추가'를 누른 뒤 오른쪽 위 '추가'를 탭하세요."
                  : "Scroll down and tap 'Add to Home Screen', then tap Add."}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 min-h-[46px] w-full rounded-2xl bg-white/10 text-sm font-semibold text-white hover:bg-white/15"
            >
              {isKo ? "확인했어요" : "Got it"}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                <Smartphone className="h-5 w-5" />
              </div>
              <p className="text-xs leading-relaxed text-white/85">
                {isKo
                  ? "브라우저 우측 상단 메뉴(⋮)에서 '앱 설치' 또는 '홈 화면에 추가'를 선택해 주세요."
                  : "Open your browser menu (⋮) and choose 'Install app' or 'Add to Home screen'."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] w-full rounded-2xl bg-white/10 text-sm font-semibold text-white hover:bg-white/15"
            >
              {isKo ? "닫기" : "Close"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
