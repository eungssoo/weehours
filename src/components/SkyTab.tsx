"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  Mic,
  Pause,
  Play,
  Send,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { playSoftChime, triggerHaptic } from "@/lib/chime";
import { SIGNAL_LABELS, t } from "@/lib/i18n";
import { blobToDataUrl, pickSupportedAudioMime } from "@/lib/mediaUtils";
import { getCityTimeInfo } from "@/lib/skyUtils";
import type {
  AppLang,
  PartnerProfile,
  SignalEntry,
  SignalTag,
  WeatherSnapshot,
} from "@/types/weehours";
import { DualSkyCard } from "./DualSkyCard";

const SIGNAL_TAGS: SignalTag[] = ["thinking", "morning", "night", "miss"];

export function SkyTab({
  me,
  partner,
  weatherMe,
  weatherPartner,
  signals,
  voiceDropCount,
  now,
  lang,
  pushSubscribed,
  pushBusy,
  onTogglePush,
  onOpenSchedule,
  onOpenVoiceArchive,
  onSendSignal,
  onAddVoiceDrop,
}: {
  me: PartnerProfile;
  partner: PartnerProfile;
  weatherMe: WeatherSnapshot | null;
  weatherPartner: WeatherSnapshot | null;
  signals: SignalEntry[];
  voiceDropCount: number;
  now: Date;
  lang: AppLang;
  pushSubscribed: boolean;
  pushBusy: boolean;
  onTogglePush: () => Promise<void>;
  onOpenSchedule: () => void;
  onOpenVoiceArchive: () => void;
  onSendSignal: (localDate: string, tag: SignalTag, message?: string) => Promise<void>;
  onAddVoiceDrop: (payload: {
    audioDataUrl: string;
    durationMs: number;
    caption: string;
    senderLocalTime: string;
    partnerLocalTime: string;
  }) => Promise<void>;
}) {
  const text = t(lang);
  const myTimeInfo = getCityTimeInfo(now, me.city.tz, lang);
  const partnerTimeInfo = getCityTimeInfo(now, partner.city.tz, lang);

  // Signal state (once per sender local day!)
  const [selectedSignalTag, setSelectedSignalTag] = useState<SignalTag>("thinking");
  const [customSignalText, setCustomSignalText] = useState("");
  const [sendingSignal, setSendingSignal] = useState(false);

  const resolveSignalText = (sig: SignalEntry) =>
    sig.message?.trim() || SIGNAL_LABELS[sig.tag]?.[lang] || sig.tag;

  const myTodaySignal = signals.find(
    (s) => s.senderRole === me.role && s.localDate === myTimeInfo.dateKey
  );
  const partnerLatestSignal = signals.find(
    (s) =>
      s.senderRole === partner.role &&
      (s.localDate === partnerTimeInfo.dateKey || Date.now() - s.createdAt < 24 * 3600 * 1000)
  );

  // 10-Second Voice Drop recorder
  const [recording, setRecording] = useState(false);
  const [recordMs, setRecordMs] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDurationMs, setRecordedDurationMs] = useState(0);
  const [voiceCaption, setVoiceCaption] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [playingDraft, setPlayingDraft] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTsRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      if (audioElRef.current) audioElRef.current.pause();
    };
  }, [recordedUrl]);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setVoiceError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError(text.voiceMicError);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickSupportedAudioMime();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 24000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      startTsRef.current = Date.now();
      setRecordMs(0);
      setRecordedBlob(null);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const duration = Math.min(10_000, Date.now() - startTsRef.current);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          setRecordedBlob(blob);
          setRecordedDurationMs(duration);
          setRecordedUrl(URL.createObjectURL(blob));
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      triggerHaptic(14);
      setRecording(true);

      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTsRef.current;
        setRecordMs(Math.min(10_000, elapsed));
        if (elapsed >= 10_000) {
          stopRecording();
        }
      }, 80);
    } catch {
      setVoiceError(text.voiceMicError);
    }
  };

  const handleSendVoice = async () => {
    if (!recordedBlob || sendingVoice) return;
    setSendingVoice(true);
    setVoiceError(null);
    try {
      const audioDataUrl = await blobToDataUrl(recordedBlob);
      const myShort = me.city.name.split(",")[0];
      const partnerShort = partner.city.name.split(",")[0];
      await onAddVoiceDrop({
        audioDataUrl,
        durationMs: recordedDurationMs || 2000,
        caption: voiceCaption.trim(),
        senderLocalTime: `${myShort} ${myTimeInfo.timeText}`,
        partnerLocalTime: `${partnerShort} ${partnerTimeInfo.timeText}`,
      });
      triggerHaptic(14);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedBlob(null);
      setRecordedUrl(null);
      setVoiceCaption("");
      setRecordMs(0);
    } catch {
      setVoiceError(
        lang === "ko" ? "음성 전송에 실패했어요. 다시 시도해 주세요." : "Failed to save voice drop."
      );
    } finally {
      setSendingVoice(false);
    }
  };

  const togglePlayDraft = () => {
    if (!recordedUrl) return;
    if (playingDraft && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingDraft(false);
      return;
    }
    if (audioElRef.current) audioElRef.current.pause();
    const audio = new Audio(recordedUrl);
    audioElRef.current = audio;
    setPlayingDraft(true);
    audio.onended = () => setPlayingDraft(false);
    audio.onerror = () => setPlayingDraft(false);
    audio.play().catch(() => setPlayingDraft(false));
  };

  const handleSendSignalClick = async () => {
    if (myTodaySignal || sendingSignal) return;
    setSendingSignal(true);
    triggerHaptic([16, 40, 20]);
    playSoftChime("signal");
    try {
      const custom = customSignalText.trim().slice(0, 80);
      await onSendSignal(myTimeInfo.dateKey, selectedSignalTag, custom);
      setCustomSignalText("");
    } finally {
      setSendingSignal(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-rise">
        <DualSkyCard
          me={me}
          partner={partner}
          weatherMe={weatherMe}
          weatherPartner={weatherPartner}
          now={now}
          lang={lang}
          onOpenSchedule={onOpenSchedule}
        />
      </div>

      {/* Once-a-Day One-Tap Signal + 10s Voice Drop Recorder (Archive lives in TodayTab) */}
      <div className="grid gap-4 md:grid-cols-2">
        <section
          className="surface-card card-rise flex flex-col justify-between rounded-3xl p-4"
          style={{ animationDelay: "45ms" }}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">{text.signalTitle}</h3>
                  <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    {text.signalDailyCap}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{text.signalSub}</p>
              </div>

              <button
                type="button"
                onClick={onTogglePush}
                disabled={pushBusy}
                className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition active:scale-95 disabled:opacity-50 ${
                  pushSubscribed
                    ? "border-emerald-400/40 bg-emerald-400/12 text-emerald-200"
                    : "border-white/12 bg-white/[0.05] text-white/80 hover:bg-white/[0.1]"
                }`}
              >
                {pushSubscribed ? (
                  <BellRing className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Bell className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span>{pushSubscribed ? text.pushEnabled : text.pushEnable}</span>
              </button>
            </div>

            {partnerLatestSignal ? (
              <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-100">
                    {partner.name} {text.signalReceivedFrom}
                  </p>
                  <p className="break-words text-xs text-amber-200/90">
                    “{resolveSignalText(partnerLatestSignal)}”
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                {text.signalNoneYet}
              </p>
            )}

            {!myTodaySignal && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {SIGNAL_TAGS.map((tag) => {
                    const isPresetActive =
                      !customSignalText.trim() && selectedSignalTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedSignalTag(tag);
                          setCustomSignalText("");
                          triggerHaptic(8);
                        }}
                        className={`min-h-[38px] rounded-full border px-3 text-xs font-medium transition ${
                          isPresetActive
                            ? "border-amber-400/70 bg-amber-400/20 text-amber-100"
                            : "border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.07]"
                        }`}
                      >
                        {SIGNAL_LABELS[tag][lang]}
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <input
                    type="text"
                    maxLength={80}
                    value={customSignalText}
                    onChange={(e) => setCustomSignalText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSendSignalClick();
                      }
                    }}
                    placeholder={text.signalCustomPlaceholder}
                    className={`min-h-[44px] w-full rounded-2xl border bg-black/30 px-3.5 pr-12 text-sm text-white placeholder:text-white/35 transition focus:outline-none ${
                      customSignalText.trim()
                        ? "border-amber-400/65"
                        : "border-white/10 focus:border-amber-400/60"
                    }`}
                  />
                  {customSignalText.length > 0 && (
                    <span className="tabular-nums pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/45">
                      {customSignalText.length}/80
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4">
            {myTodaySignal ? (
              <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-center text-sm font-semibold text-emerald-200">
                <Check className="h-4 w-4 shrink-0" />
                <span className="break-words">
                  {text.signalSentToday} · {resolveSignalText(myTodaySignal)}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSendSignalClick}
                disabled={sendingSignal}
                className="animate-signal-pulse flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 text-sm font-semibold text-zinc-950 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                <span>{text.signalSend}</span>
              </button>
            )}
          </div>
        </section>

        {/* Clean 10s Voice Drop Recorder (saved drops live in Archive, keeping Home clean!) */}
        <section
          className="surface-card card-rise flex flex-col justify-between rounded-3xl p-4"
          style={{ animationDelay: "90ms" }}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{text.voiceTitle}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{text.voiceSub}</p>
              </div>
              <Volume2 className="h-4 w-4 shrink-0 text-sky-300/80" />
            </div>

            {voiceError && (
              <p className="mt-2.5 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {voiceError}
              </p>
            )}

            {/* Bespoke Waveform Visual */}
            {!recording && !recordedUrl && (
              <div className="mt-3 flex items-center justify-center rounded-2xl border border-white/6 bg-black/20 py-4">
                <svg width="164" height="36" viewBox="0 0 164 36" fill="none" aria-hidden="true">
                  {[8, 16, 26, 14, 30, 22, 12, 34, 24, 18, 28, 14, 20, 10].map((h, i) => (
                    <rect
                      key={i}
                      x={10 + i * 11}
                      y={(36 - h) / 2}
                      width="4.5"
                      height={h}
                      rx="2.25"
                      fill={i === 7 ? "#F4A261" : "#7CB7E8"}
                      fillOpacity={i === 7 ? 0.9 : 0.35 + (i % 3) * 0.16}
                    />
                  ))}
                </svg>
              </div>
            )}

            <div className="mt-3">
              {recording ? (
                <div className="space-y-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-rose-200">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 animate-ping rounded-full bg-rose-400" />
                      {text.voiceRecording}
                    </span>
                    <span className="tabular-nums">
                      {(recordMs / 1000).toFixed(1)}s / 10.0s
                    </span>
                  </div>
                  <div className="flex h-7 items-center justify-center gap-1">
                    {Array.from({ length: 14 }).map((_, idx) => (
                      <span
                        key={idx}
                        className="animate-wave h-6 w-1 rounded-full bg-rose-300/80"
                        style={{ animationDelay: `${idx * 0.06}s` }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-3 text-sm font-semibold text-white transition active:scale-95"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{text.voiceStop}</span>
                  </button>
                </div>
              ) : recordedUrl ? (
                <div className="space-y-2.5 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={togglePlayDraft}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-400 text-zinc-950"
                    >
                      {playingDraft ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      )}
                    </button>
                    <span className="tabular-nums flex-1 text-xs font-medium text-sky-100">
                      {(recordedDurationMs / 1000).toFixed(1)}s
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
                        setRecordedUrl(null);
                        setRecordedBlob(null);
                      }}
                      className="min-h-[36px] px-2 text-xs text-white/60 hover:text-white"
                    >
                      {text.voiceDiscard}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={voiceCaption}
                      onChange={(e) => setVoiceCaption(e.target.value)}
                      placeholder={text.voiceCaptionPlaceholder}
                      className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white placeholder:text-white/35 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSendVoice}
                      disabled={sendingVoice}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 text-sm font-semibold text-zinc-950 transition active:scale-95 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{text.voiceSend}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startRecording}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-400/12 px-4 text-sm font-semibold text-sky-100 transition hover:bg-sky-400/20 active:scale-[0.98]"
                >
                  <Mic className="h-4 w-4" />
                  <span>{text.voiceRecord}</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenVoiceArchive}
            className="mt-4 flex min-h-[42px] w-full items-center justify-between rounded-2xl border border-white/8 bg-white/[0.03] px-3.5 text-xs font-medium text-white/75 transition hover:bg-white/[0.08] hover:text-white"
          >
            <span className="tabular-nums">
              {text.archiveOpenVoiceBtn} ({voiceDropCount})
            </span>
            <ArrowUpRight className="h-4 w-4 text-sky-300" />
          </button>
        </section>
      </div>
    </div>
  );
}
