"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Mic, Pause, Play, Send, Sparkles, Square, Trash2, Volume2 } from "lucide-react";
import { MOOD_LABELS, SIGNAL_LABELS, t } from "@/lib/i18n";
import { blobToDataUrl, pickSupportedAudioMime } from "@/lib/mediaUtils";
import { getCityTimeInfo } from "@/lib/skyUtils";
import type {
  AppLang,
  MoodId,
  PartnerProfile,
  SignalEntry,
  SignalTag,
  VoiceDropEntry,
  WeatherSnapshot,
} from "@/types/weehours";
import { DualSkyCard } from "./DualSkyCard";
import { ALL_MOODS, MoodSticker } from "./MoodStickers";

const SIGNAL_TAGS: SignalTag[] = ["thinking", "morning", "night", "miss"];

export function SkyTab({
  me,
  partner,
  weatherMe,
  weatherPartner,
  signals,
  voiceDrops,
  now,
  lang,
  onUpdateMood,
  onSendSignal,
  onAddVoiceDrop,
  onDeleteVoiceDrop,
}: {
  me: PartnerProfile;
  partner: PartnerProfile;
  weatherMe: WeatherSnapshot | null;
  weatherPartner: WeatherSnapshot | null;
  signals: SignalEntry[];
  voiceDrops: VoiceDropEntry[];
  now: Date;
  lang: AppLang;
  onUpdateMood: (mood: MoodId, note: string) => Promise<void>;
  onSendSignal: (localDate: string, tag: SignalTag) => Promise<void>;
  onAddVoiceDrop: (payload: {
    audioDataUrl: string;
    durationMs: number;
    caption: string;
    senderLocalTime: string;
    partnerLocalTime: string;
  }) => Promise<void>;
  onDeleteVoiceDrop: (id: string) => Promise<void>;
}) {
  const text = t(lang);
  const myTimeInfo = getCityTimeInfo(now, me.city.tz, lang);
  const partnerTimeInfo = getCityTimeInfo(now, partner.city.tz, lang);

  // Mood state
  const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
  const [draftMood, setDraftMood] = useState<MoodId>(me.mood);
  const [draftNote, setDraftNote] = useState(me.moodNote);

  useEffect(() => {
    setDraftMood(me.mood);
    setDraftNote(me.moodNote);
  }, [me.mood, me.moodNote]);

  // Signal state (once per sender local day!)
  const [selectedSignalTag, setSelectedSignalTag] = useState<SignalTag>("thinking");
  const [sendingSignal, setSendingSignal] = useState(false);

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

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTsRef = useRef<number>(0);

  // Playback state
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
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
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedBlob(null);
      setRecordedUrl(null);
      setVoiceCaption("");
      setRecordMs(0);
    } catch {
      setVoiceError(lang === "ko" ? "음성 전송에 실패했어요. 다시 시도해 주세요." : "Failed to save voice drop.");
    } finally {
      setSendingVoice(false);
    }
  };

  const togglePlayVoice = (id: string, src: string) => {
    if (playingId === id && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    const audio = new Audio(src);
    audioElRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  };

  const handleSendSignalClick = async () => {
    if (myTodaySignal || sendingSignal) return;
    setSendingSignal(true);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([18, 40, 24]);
    }
    try {
      await onSendSignal(myTimeInfo.dateKey, selectedSignalTag);
    } finally {
      setSendingSignal(false);
    }
  };

  const handleQuickMoodPick = async (mood: MoodId) => {
    setDraftMood(mood);
    await onUpdateMood(mood, draftNote);
  };

  const handleMoodNoteSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateMood(draftMood, draftNote);
    setMoodDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      <DualSkyCard
        me={me}
        partner={partner}
        weatherMe={weatherMe}
        weatherPartner={weatherPartner}
        now={now}
        lang={lang}
        onTapMyMood={() => setMoodDrawerOpen((prev) => !prev)}
      />

      {/* Today's Cute Mood Sticker Bar */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <MoodSticker mood={me.mood} size={32} />
            <div>
              <h3 className="text-sm font-semibold text-white">{text.moodTitle}</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {MOOD_LABELS[me.mood][lang]}
                {me.moodNote ? ` · ${me.moodNote}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMoodDrawerOpen((v) => !v)}
            className="min-h-[44px] rounded-full border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-white/85 transition hover:bg-white/10"
          >
            {moodDrawerOpen ? text.close : text.moodChangeBtn}
          </button>
        </div>

        {/* Always-handy horizontal sticker strip */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {ALL_MOODS.map((m) => {
            const active = me.mood === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleQuickMoodPick(m)}
                className={`flex min-h-[64px] min-w-[66px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border px-2.5 py-2 transition active:scale-95 ${
                  active
                    ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                    : "border-white/8 bg-white/[0.03] text-white/70 hover:bg-white/[0.07]"
                }`}
              >
                <MoodSticker mood={m} size={36} />
                <span className="text-[11px] font-medium">{MOOD_LABELS[m][lang]}</span>
              </button>
            );
          })}
        </div>

        {moodDrawerOpen && (
          <form onSubmit={handleMoodNoteSave} className="mt-3 flex gap-2">
            <input
              type="text"
              maxLength={80}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder={text.moodNotePlaceholder}
              className="min-h-[44px] flex-1 rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] shrink-0 rounded-2xl bg-amber-400 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-95"
            >
              {text.moodSave}
            </button>
          </form>
        )}
      </section>

      {/* Once-a-Day One-Tap Signal + 10s Voice Drop */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Once-a-Day Signal */}
        <section className="surface-card flex flex-col justify-between rounded-3xl p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{text.signalTitle}</h3>
                <p className="text-xs text-[var(--text-secondary)]">{text.signalSub}</p>
              </div>
              <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                {text.signalDailyCap}
              </span>
            </div>

            {partnerLatestSignal ? (
              <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-100">
                    {partner.name} {text.signalReceivedFrom}
                  </p>
                  <p className="text-xs text-amber-200/80">
                    “{SIGNAL_LABELS[partnerLatestSignal.tag]?.[lang] || partnerLatestSignal.tag}”
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                {text.signalNoneYet}
              </p>
            )}

            {!myTodaySignal && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SIGNAL_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedSignalTag(tag)}
                    className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition ${
                      selectedSignalTag === tag
                        ? "border-amber-400/70 bg-amber-400/20 text-amber-100"
                        : "border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.07]"
                    }`}
                  >
                    {SIGNAL_LABELS[tag][lang]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4">
            {myTodaySignal ? (
              <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 text-sm font-semibold text-emerald-200">
                <Check className="h-4 w-4" />
                <span>
                  {text.signalSentToday} · {SIGNAL_LABELS[myTodaySignal.tag]?.[lang]}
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

        {/* 10s Voice Drop */}
        <section className="surface-card flex flex-col justify-between rounded-3xl p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{text.voiceTitle}</h3>
                <p className="text-xs text-[var(--text-secondary)]">{text.voiceSub}</p>
              </div>
              <Volume2 className="h-4 w-4 text-sky-300/80" />
            </div>

            {voiceError && (
              <p className="mt-2.5 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {voiceError}
              </p>
            )}

            {/* Recorder controls */}
            <div className="mt-3">
              {recording ? (
                <div className="space-y-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-rose-200">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping" />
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
                      onClick={() => togglePlayVoice("__draft__", recordedUrl)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-400 text-zinc-950"
                    >
                      {playingId === "__draft__" ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current ml-0.5" />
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
                      className="text-xs text-white/60 hover:text-white"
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
                      className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white placeholder:text-white/35 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSendVoice}
                      disabled={sendingVoice}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 text-sm font-semibold text-zinc-950 transition active:scale-95 disabled:opacity-60"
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

          {/* Recent voice drops list */}
          <div className="mt-4 space-y-2">
            {voiceDrops.length === 0 ? (
              <p className="rounded-2xl bg-white/[0.03] px-3.5 py-3 text-xs text-[var(--text-muted)]">
                {text.voiceEmpty}
              </p>
            ) : (
              voiceDrops.slice(0, 4).map((drop) => {
                const isMine = drop.senderRole === me.role;
                const senderName = isMine ? me.name : partner.name;
                const isPlaying = playingId === drop.id;
                return (
                  <div
                    key={drop.id}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 ${
                      isMine
                        ? "border-white/8 bg-white/[0.03]"
                        : "border-sky-300/20 bg-sky-400/[0.08]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePlayVoice(drop.id, drop.audioDataUrl)}
                      aria-label={isPlaying ? "Pause" : "Play"}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                        isMine
                          ? "bg-white/15 text-white"
                          : "bg-sky-400 text-zinc-950"
                      }`}
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">{senderName}</span>
                        <span className="tabular-nums text-[11px] text-white/50">
                          {(drop.durationMs / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <p className="truncate text-xs text-white/75">
                        {drop.caption || drop.senderLocalTime}
                      </p>
                      <p className="tabular-nums truncate text-[10px] text-white/45">
                        {drop.senderLocalTime}
                        {drop.partnerLocalTime ? ` · ${drop.partnerLocalTime}` : ""}
                      </p>
                    </div>
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => onDeleteVoiceDrop(drop.id)}
                        aria-label={text.delete}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-white/35 transition hover:bg-white/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
