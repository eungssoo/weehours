"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dices,
  Lock,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { MISSION_IDEAS } from "@/data/presets";
import { pushBackHandler } from "@/lib/backStack";
import { t } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/mediaUtils";
import { formatWeatherSummary, getCityTimeInfo } from "@/lib/skyUtils";
import type {
  AppLang,
  DailyQuestionEntry,
  MissionEntry,
  PartnerProfile,
  WeatherSnapshot,
} from "@/types/weehours";

export function TodayTab({
  me,
  partner,
  weatherMe,
  weatherPartner,
  missions,
  todayQuestion,
  pastQuestions,
  now,
  lang,
  onAssignMission,
  onCompleteMission,
  onDeleteMission,
  onAnswerQuestion,
  onRefreshQuestion,
}: {
  me: PartnerProfile;
  partner: PartnerProfile;
  weatherMe: WeatherSnapshot | null;
  weatherPartner: WeatherSnapshot | null;
  missions: MissionEntry[];
  todayQuestion: DailyQuestionEntry | null;
  pastQuestions: DailyQuestionEntry[];
  now: Date;
  lang: AppLang;
  onAssignMission: (promptText: string, dateKey: string) => Promise<void>;
  onCompleteMission: (
    missionId: string,
    payload: {
      photoDataUrl: string;
      caption: string;
      stampATime: string;
      stampAWeather: string;
      stampBTime: string;
      stampBWeather: string;
    }
  ) => Promise<void>;
  onDeleteMission: (missionId: string) => Promise<void>;
  onAnswerQuestion: (questionId: string, answerText: string) => Promise<void>;
  onRefreshQuestion: () => Promise<void>;
}) {
  const text = t(lang);
  const myTime = getCityTimeInfo(now, me.city.tz, lang);
  const partnerTime = getCityTimeInfo(now, partner.city.tz, lang);

  // Mission state
  const [missionDraft, setMissionDraft] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [activeCompleteId, setActiveCompleteId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lightboxMission, setLightboxMission] = useState<MissionEntry | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!lightboxMission) return;
    const remove = pushBackHandler("polaroid-lightbox", () => {
      setLightboxMission(null);
      return true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxMission(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      remove();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxMission]);

  // Question state
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [refreshingQ, setRefreshingQ] = useState(false);
  const [showPastQ, setShowPastQ] = useState(false);
  const [showBothLangs, setShowBothLangs] = useState(false);

  const pendingForMe = missions.filter((m) => m.targetRole === me.role && !m.completedAt);
  const pendingForPartner = missions.filter((m) => m.targetRole === partner.role && !m.completedAt);
  const completedMissions = missions.filter((m) => Boolean(m.completedAt && m.photoDataUrl));

  const handleRollIdea = () => {
    const pick = MISSION_IDEAS[Math.floor(Math.random() * MISSION_IDEAS.length)];
    setMissionDraft(pick[lang]);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionDraft.trim() || assigning) return;
    setAssigning(true);
    try {
      await onAssignMission(missionDraft.trim(), partnerTime.dateKey);
      setMissionDraft("");
    } finally {
      setAssigning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPreviewPhoto(compressed);
    } catch {
      // ignore invalid file
    }
    e.target.value = "";
  };

  const handleSubmitProof = async (missionId: string) => {
    if (!previewPhoto || uploading) return;
    setUploading(true);
    try {
      const aProfile = me.role === "a" ? me : partner;
      const bProfile = me.role === "a" ? partner : me;
      const aWeather = me.role === "a" ? weatherMe : weatherPartner;
      const bWeather = me.role === "a" ? weatherPartner : weatherMe;
      const aTime = getCityTimeInfo(now, aProfile.city.tz, "en");
      const bTime = getCityTimeInfo(now, bProfile.city.tz, "en");

      await onCompleteMission(missionId, {
        photoDataUrl: previewPhoto,
        caption: photoCaption.trim(),
        stampATime: `${aProfile.city.name.split(",")[0]} ${aTime.timeText}`,
        stampAWeather: formatWeatherSummary(aWeather, "en"),
        stampBTime: `${bProfile.city.name.split(",")[0]} ${bTime.timeText}`,
        stampBWeather: formatWeatherSummary(bWeather, "en"),
      });
      setPreviewPhoto(null);
      setPhotoCaption("");
      setActiveCompleteId(null);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayQuestion || !answerDraft.trim() || submittingAnswer) return;
    setSubmittingAnswer(true);
    try {
      await onAnswerQuestion(todayQuestion.id, answerDraft.trim());
      setAnswerDraft("");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleRefreshQuestion = async () => {
    if (refreshingQ) return;
    setRefreshingQ(true);
    try {
      await onRefreshQuestion();
    } finally {
      setRefreshingQ(false);
    }
  };

  const canRefreshQuestion =
    todayQuestion && !todayQuestion.myAnswer && !todayQuestion.partnerAnswered;

  return (
    <div className="space-y-5">
      {/* 1. AI Daily Question (Simultaneous Reveal) */}
      <section className="surface-card overflow-hidden rounded-3xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <h2 className="text-sm font-semibold text-white">{text.questionTitle}</h2>
              {todayQuestion && (
                <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/70">
                  {todayQuestion.category}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{text.questionSub}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowBothLangs((v) => !v)}
              className="min-h-[40px] rounded-full border border-white/10 bg-white/5 px-3 text-[11px] font-medium text-white/75 hover:bg-white/10"
            >
              KO/EN
            </button>
            {canRefreshQuestion && (
              <button
                type="button"
                onClick={handleRefreshQuestion}
                disabled={refreshingQ}
                className="flex min-h-[40px] items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 text-[11px] font-medium text-white/80 hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${refreshingQ ? "animate-spin" : ""}`} />
                <span>{refreshingQ ? text.questionGenerating : text.questionNewAi}</span>
              </button>
            )}
          </div>
        </div>

        {todayQuestion ? (
          <div className="mt-4">
            <div className="rounded-2xl border border-amber-300/15 bg-gradient-to-br from-amber-400/10 via-white/[0.03] to-sky-400/10 p-4">
              <p className="text-base font-semibold leading-snug text-white sm:text-lg">
                {lang === "ko" ? todayQuestion.questionKo : todayQuestion.questionEn}
              </p>
              {showBothLangs && (
                <p className="mt-1.5 text-xs leading-relaxed text-white/65">
                  {lang === "ko" ? todayQuestion.questionEn : todayQuestion.questionKo}
                </p>
              )}
            </div>

            {todayQuestion.unlocked ? (
              <div className="mt-3 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{text.questionUnlocked}</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                    <p className="text-[11px] font-semibold text-amber-200">{me.name}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-white/95">
                      {todayQuestion.myAnswer}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-sky-400/20 bg-sky-400/[0.07] p-3.5">
                    <p className="text-[11px] font-semibold text-sky-200">{partner.name}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-white/95">
                      {todayQuestion.partnerAnswer}
                    </p>
                  </div>
                </div>
              </div>
            ) : todayQuestion.myAnswer ? (
              <div className="mt-3 space-y-2.5">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <p className="text-[11px] font-semibold text-amber-200">{me.name}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-white/90">
                    {todayQuestion.myAnswer}
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-dashed border-white/15 bg-black/20 px-3.5 py-3 text-xs text-white/70">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{text.questionWaitingPartner}</span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitAnswer} className="mt-3 space-y-2.5">
                {todayQuestion.partnerAnswered && (
                  <div className="flex items-center gap-2 rounded-2xl border border-sky-400/30 bg-sky-400/12 px-3.5 py-2.5 text-xs font-medium text-sky-100">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>
                      {partner.name} {text.questionPartnerAnsweredLock}
                    </span>
                  </div>
                )}
                <textarea
                  rows={2}
                  maxLength={500}
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder={text.questionInputPlaceholder}
                  className="w-full resize-none rounded-2xl border border-white/10 bg-black/30 p-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!answerDraft.trim() || submittingAnswer}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                  <span>{text.questionSubmit}</span>
                </button>
              </form>
            )}
          </div>
        ) : null}

        {/* Past Q&As toggle */}
        {pastQuestions.length > 0 && (
          <div className="mt-4 border-t border-white/8 pt-3">
            <button
              type="button"
              onClick={() => setShowPastQ((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-white/65 hover:text-white"
            >
              <span>
                {text.questionPastTitle} ({pastQuestions.length})
              </span>
              {showPastQ ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showPastQ && (
              <div className="mt-3 space-y-2.5">
                {pastQuestions.map((pq) => (
                  <div key={pq.id} className="rounded-2xl border border-white/8 bg-black/20 p-3">
                    <p className="tabular-nums text-[10px] text-white/45">{pq.dateKey}</p>
                    <p className="mt-0.5 text-xs font-semibold text-white/90">
                      {lang === "ko" ? pq.questionKo : pq.questionEn}
                    </p>
                    {pq.unlocked ? (
                      <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                        <p className="rounded-xl bg-white/[0.04] p-2 text-white/80">
                          <span className="font-semibold text-amber-200">{me.name}: </span>
                          {pq.myAnswer}
                        </p>
                        <p className="rounded-xl bg-sky-400/[0.06] p-2 text-white/80">
                          <span className="font-semibold text-sky-200">{partner.name}: </span>
                          {pq.partnerAnswer}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-white/45">
                        {lang === "ko" ? "미공개 질문" : "Not unlocked yet"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Daily Morning Missions */}
      <section className="space-y-3">
        <h2 className="px-1 text-sm font-semibold text-white">{text.missionSectionTitle}</h2>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Incoming mission for me */}
          <div className="surface-card rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                {text.missionForMe}
              </span>
              <span className="tabular-nums text-[11px] text-white/45">{myTime.dateKey}</span>
            </div>

            {pendingForMe.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-white/[0.03] px-3.5 py-4 text-xs text-[var(--text-muted)]">
                {text.missionNoneForMe}
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {pendingForMe.map((m) => {
                  const isCompleting = activeCompleteId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] p-3.5"
                    >
                      <p className="text-sm font-semibold text-white">“{m.promptText}”</p>
                      <p className="mt-1 text-[11px] text-amber-200/75">
                        {lang === "ko"
                          ? `${partner.name}${text.missionFromPrefix}`
                          : `${text.missionFromPrefix} ${partner.name}`}
                      </p>

                      {!isCompleting ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCompleteId(m.id);
                            setPreviewPhoto(null);
                            setPhotoCaption("");
                          }}
                          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 text-xs font-semibold text-zinc-950 transition active:scale-95"
                        >
                          <Camera className="h-4 w-4" />
                          <span>{text.missionCompletePhoto}</span>
                        </button>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                          {previewPhoto ? (
                            <div className="overflow-hidden rounded-xl border border-white/15 bg-black">
                              <img
                                src={previewPhoto}
                                alt="Preview"
                                className="aspect-[4/3] w-full object-cover"
                              />
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-amber-300/40 bg-black/25 text-xs font-medium text-amber-100 hover:bg-black/40"
                            >
                              <Camera className="h-6 w-6 text-amber-300" />
                              <span>{text.missionCompletePhoto}</span>
                            </button>
                          )}

                          <input
                            type="text"
                            maxLength={120}
                            value={photoCaption}
                            onChange={(e) => setPhotoCaption(e.target.value)}
                            placeholder={text.missionCaptionPlaceholder}
                            className="min-h-[42px] w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white placeholder:text-white/35 focus:outline-none"
                          />

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCompleteId(null);
                                setPreviewPhoto(null);
                              }}
                              className="min-h-[42px] rounded-xl border border-white/12 px-3 text-xs text-white/75"
                            >
                              {text.close}
                            </button>
                            <button
                              type="button"
                              disabled={!previewPhoto || uploading}
                              onClick={() => handleSubmitProof(m.id)}
                              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-semibold text-zinc-950 disabled:opacity-45"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>{text.missionSubmitProof}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Assign mission for partner */}
          <div className="surface-card rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                {lang === "ko"
                  ? `${partner.name}${text.missionForPartner}`
                  : `${text.missionForPartner} ${partner.name}`}
              </span>
              <button
                type="button"
                onClick={handleRollIdea}
                className="flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-white/12"
              >
                <Dices className="h-3.5 w-3.5" />
                <span>{text.missionSuggest}</span>
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-3 space-y-2.5">
              <input
                type="text"
                maxLength={140}
                value={missionDraft}
                onChange={(e) => setMissionDraft(e.target.value)}
                placeholder={text.missionInputPlaceholder}
                className="min-h-[44px] w-full rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!missionDraft.trim() || assigning}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-4 text-xs font-semibold text-zinc-950 transition hover:bg-sky-300 active:scale-[0.98] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{text.missionAssign}</span>
              </button>
            </form>

            {pendingForPartner.length > 0 && (
              <div className="mt-3 space-y-2">
                {pendingForPartner.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white/90">{m.promptText}</p>
                      <p className="text-[10px] text-white/45">{text.missionWaiting}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMission(m.id)}
                      aria-label={text.delete}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/40 hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Polaroid Archive */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-white">{text.archiveTitle}</h2>
          <span className="tabular-nums text-xs text-white/50">{completedMissions.length}</span>
        </div>

        {completedMissions.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
            <svg width="68" height="60" viewBox="0 0 68 60" fill="none" aria-hidden="true">
              <rect x="8" y="6" width="44" height="48" rx="6" transform="rotate(-6 8 6)" fill="#1D2436" stroke="#FFFFFF" strokeOpacity="0.16" />
              <rect x="18" y="8" width="44" height="48" rx="6" transform="rotate(4 18 8)" fill="#242C42" stroke="#F4A261" strokeOpacity="0.45" />
              <rect x="23" y="14" width="34" height="26" rx="3" transform="rotate(4 23 14)" fill="#0F1420" />
              <circle cx="34" cy="24" r="4" fill="#FDE68A" fillOpacity="0.8" />
              <path d="M23 36l9-7 7 6 6-4 9 7" stroke="#7CB7E8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
              {text.archiveEmpty}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {completedMissions.map((m) => {
              const completer = m.targetRole === me.role ? me.name : partner.name;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLightboxMission(m)}
                  className="group overflow-hidden rounded-2xl border border-white/12 bg-[#f5f3ee] p-2 pb-3 text-left text-zinc-900 shadow-lg transition hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-zinc-200">
                    {m.photoDataUrl && (
                      <img
                        src={m.photoDataUrl}
                        alt={m.promptText}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <p className="mt-2 line-clamp-1 text-xs font-semibold text-zinc-900">
                    {m.caption || m.promptText}
                  </p>
                  <p className="tabular-nums mt-1 truncate text-[10px] font-medium text-zinc-500">
                    {completer} · {m.stampATime || m.dateKey}
                  </p>
                  {m.stampBTime && (
                    <p className="tabular-nums truncate text-[10px] text-zinc-500">
                      {m.stampBTime}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Polaroid Lightbox Modal */}
      {lightboxMission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxMission(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl bg-[#f7f5f0] p-3.5 pb-5 text-zinc-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="tabular-nums text-xs font-semibold text-zinc-500">
                {lightboxMission.dateKey}
              </span>
              <button
                type="button"
                onClick={() => setLightboxMission(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10 text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {lightboxMission.photoDataUrl && (
              <img
                src={lightboxMission.photoDataUrl}
                alt={lightboxMission.promptText}
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            )}
            <p className="mt-3 text-xs font-medium text-zinc-500">
              {lightboxMission.promptText}
            </p>
            {lightboxMission.caption && (
              <p className="mt-1 text-base font-semibold text-zinc-900">
                “{lightboxMission.caption}”
              </p>
            )}
            <div className="tabular-nums mt-3 grid grid-cols-2 gap-2 rounded-xl bg-zinc-200/80 p-2.5 text-[11px] text-zinc-700">
              <div>
                <p className="font-semibold">{lightboxMission.stampATime}</p>
                <p className="text-zinc-500">{lightboxMission.stampAWeather}</p>
              </div>
              <div>
                <p className="font-semibold">{lightboxMission.stampBTime}</p>
                <p className="text-zinc-500">{lightboxMission.stampBWeather}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
