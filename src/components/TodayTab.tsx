"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  CheckCircle2,
  Dices,
  Heart,
  ImagePlus,
  List,
  Lock,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { MISSION_IDEAS } from "@/data/presets";
import { pushBackHandler } from "@/lib/backStack";
import { playSoftChime, triggerHaptic } from "@/lib/chime";
import { MOOD_LABELS, t } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/mediaUtils";
import { formatWeatherSummary, getCityTimeInfo } from "@/lib/skyUtils";
import type {
  AppLang,
  ArchiveCommentEntry,
  ArchiveLikeEntry,
  ArchiveTargetType,
  DailyQuestionEntry,
  MissionEntry,
  MoodId,
  PartnerProfile,
  VoiceDropEntry,
  WeatherSnapshot,
} from "@/types/weehours";
import { MoodCalendar } from "./MoodCalendar";
import { ALL_MOODS, MoodSticker } from "./MoodStickers";
import { ReactionBar } from "./ReactionBar";

export type ArchiveSubTab = "missions" | "questions" | "voices";
const ARCHIVE_TAB_ORDER: Record<ArchiveSubTab, number> = {
  missions: 0,
  questions: 1,
  voices: 2,
};

export function TodayTab({
  me,
  partner,
  weatherMe,
  weatherPartner,
  missions,
  voiceDrops,
  todayQuestion,
  pastQuestions,
  archiveLikes,
  archiveComments,
  initialArchiveSubTab = "missions",
  now,
  lang,
  onAssignMission,
  onCompleteMission,
  onDeleteMission,
  onDeleteVoiceDrop,
  onSetQuestionMood,
  onAnswerQuestion,
  onRefreshQuestion,
  onToggleArchiveLike,
  onAddArchiveComment,
  onDeleteArchiveComment,
}: {
  me: PartnerProfile;
  partner: PartnerProfile;
  weatherMe: WeatherSnapshot | null;
  weatherPartner: WeatherSnapshot | null;
  missions: MissionEntry[];
  voiceDrops: VoiceDropEntry[];
  todayQuestion: DailyQuestionEntry | null;
  pastQuestions: DailyQuestionEntry[];
  archiveLikes: ArchiveLikeEntry[];
  archiveComments: ArchiveCommentEntry[];
  initialArchiveSubTab?: ArchiveSubTab;
  now: Date;
  lang: AppLang;
  onAssignMission: (
    promptText: string,
    dateKey: string,
    promptPhotoDataUrl?: string | null
  ) => Promise<void>;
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
  onDeleteVoiceDrop: (id: string) => Promise<void>;
  onSetQuestionMood: (questionId: string, mood: MoodId) => Promise<void>;
  onAnswerQuestion: (questionId: string, answerText: string, mood?: MoodId | null) => Promise<void>;
  onRefreshQuestion: () => Promise<void>;
  onToggleArchiveLike: (targetType: ArchiveTargetType, targetId: string) => Promise<void>;
  onAddArchiveComment: (
    targetType: ArchiveTargetType,
    targetId: string,
    body: string
  ) => Promise<void>;
  onDeleteArchiveComment: (commentId: string) => Promise<void>;
}) {
  const text = t(lang);
  const myTime = getCityTimeInfo(now, me.city.tz, lang);
  const partnerTime = getCityTimeInfo(now, partner.city.tz, lang);

  // Mission state
  const [missionDraft, setMissionDraft] = useState("");
  const [promptPhotoDraft, setPromptPhotoDraft] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [activeCompleteId, setActiveCompleteId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lightboxMission, setLightboxMission] = useState<MissionEntry | null>(null);
  const [lightboxDragY, setLightboxDragY] = useState(0);
  const dragStartRef = useRef<{ y: number; ts: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const promptPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const archiveSectionRef = useRef<HTMLElement | null>(null);

  // Unified Archive sub-tab (Today's Missions | Q&A + Stickers | Voice Drops)
  const [archiveTab, setArchiveTab] = useState<ArchiveSubTab>(initialArchiveSubTab);
  const [qaViewMode, setQaViewMode] = useState<"list" | "calendar">("calendar");
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(
    todayQuestion?.dateKey || pastQuestions[0]?.dateKey || null
  );
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (initialArchiveSubTab === "voices") {
      setArchiveTab("voices");
      setTimeout(() => {
        archiveSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 160);
    }
  }, [initialArchiveSubTab]);

  useEffect(() => {
    return () => {
      if (audioElRef.current) audioElRef.current.pause();
    };
  }, []);

  // Question state
  const [answerDraft, setAnswerDraft] = useState("");
  const [draftMood, setDraftMood] = useState<MoodId | null>(todayQuestion?.myMood || null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [refreshingQ, setRefreshingQ] = useState(false);
  const [showBothLangs, setShowBothLangs] = useState(false);

  useEffect(() => {
    setDraftMood(todayQuestion?.myMood || null);
  }, [todayQuestion?.id, todayQuestion?.myMood]);

  useEffect(() => {
    if (!lightboxMission) return;
    document.documentElement.dataset.modalOpen = "true";
    const remove = pushBackHandler("polaroid-lightbox", () => {
      setLightboxMission(null);
      return true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxMission(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      delete document.documentElement.dataset.modalOpen;
      remove();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxMission]);

  const pendingForMe = missions.filter((m) => m.targetRole === me.role && !m.completedAt);
  const pendingForPartner = missions.filter((m) => m.targetRole === partner.role && !m.completedAt);
  const completedMissions = missions.filter((m) => Boolean(m.completedAt && m.photoDataUrl));
  const archivedQuestions: DailyQuestionEntry[] = [
    ...(todayQuestion &&
    (todayQuestion.myAnswer || todayQuestion.partnerAnswered || todayQuestion.myMood)
      ? [todayQuestion]
      : []),
    ...pastQuestions,
  ];

  const togglePlayVoice = (id: string, src: string) => {
    if (playingVoiceId === id && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingVoiceId(null);
      return;
    }
    if (audioElRef.current) audioElRef.current.pause();
    const audio = new Audio(src);
    audioElRef.current = audio;
    setPlayingVoiceId(id);
    audio.onended = () => setPlayingVoiceId(null);
    audio.onerror = () => setPlayingVoiceId(null);
    audio.play().catch(() => setPlayingVoiceId(null));
  };

  const handleRollIdea = () => {
    const pick = MISSION_IDEAS[Math.floor(Math.random() * MISSION_IDEAS.length)];
    setMissionDraft(pick[lang]);
    triggerHaptic(8);
  };

  const handlePromptPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPromptPhotoDraft(compressed);
    } catch {
      // ignore invalid file
    }
    e.target.value = "";
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionDraft.trim() || assigning) return;
    setAssigning(true);
    try {
      await onAssignMission(missionDraft.trim(), partnerTime.dateKey, promptPhotoDraft);
      triggerHaptic(12);
      setMissionDraft("");
      setPromptPhotoDraft(null);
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
      triggerHaptic([12, 30, 16]);
      setPreviewPhoto(null);
      setPhotoCaption("");
      setActiveCompleteId(null);
    } finally {
      setUploading(false);
    }
  };

  const handlePickTodaySticker = async (mood: MoodId) => {
    if (!todayQuestion || !todayQuestion.editableToday) return;
    setDraftMood(mood);
    triggerHaptic(10);
    await onSetQuestionMood(todayQuestion.id, mood);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayQuestion || !answerDraft.trim() || submittingAnswer) return;
    setSubmittingAnswer(true);
    try {
      const willUnlock = todayQuestion.partnerAnswered;
      await onAnswerQuestion(todayQuestion.id, answerDraft.trim(), draftMood);
      if (willUnlock) {
        triggerHaptic([14, 36, 20]);
        playSoftChime("unlock");
      } else {
        triggerHaptic(12);
      }
      setAnswerDraft("");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleRefreshQuestion = async () => {
    if (refreshingQ || !todayQuestion?.canRefresh) return;
    setRefreshingQ(true);
    try {
      await onRefreshQuestion();
      triggerHaptic(12);
    } finally {
      setRefreshingQ(false);
    }
  };

  const canRefreshQuestion = Boolean(todayQuestion?.canRefresh);

  return (
    <div className="space-y-5">
      {/* 1. AI Daily Question + Bespoke Envelope Seal Graphic + Same-Day Mood Sticker */}
      <section className="surface-card card-rise overflow-hidden rounded-3xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Bespoke Daily Letter / Seal SVG Graphic */}
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none" className="shrink-0" aria-hidden="true">
              <rect x="3" y="8" width="38" height="28" rx="8" fill="#1A2236" stroke="#F4A261" strokeOpacity="0.45" strokeWidth="1.5" />
              <path d="M5 13l17 11 17-11" stroke="#F4A261" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle
                cx="22"
                cy="23"
                r="5"
                fill={todayQuestion?.unlocked ? "#34D399" : "#F4A261"}
                fillOpacity="0.9"
              />
            </svg>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">{text.questionTitle}</h2>
                {todayQuestion && (
                  <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/70">
                    {todayQuestion.category}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{text.questionSub}</p>
            </div>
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
                <span>{refreshingQ ? text.questionGenerating : text.questionRefreshOneLeft}</span>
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

            {/* Same-day Mood Sticker attachment */}
            <div className="mt-3 rounded-2xl border border-white/8 bg-black/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-white/70">
                  {todayQuestion.editableToday ? text.questionMoodPick : text.questionMoodLocked}
                </p>
                {draftMood && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                    {MOOD_LABELS[draftMood][lang]}
                  </span>
                )}
              </div>

              <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
                {ALL_MOODS.map((m) => {
                  const active = draftMood === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!todayQuestion.editableToday}
                      onClick={() => handlePickTodaySticker(m)}
                      className={`flex min-h-[60px] min-w-[60px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-1.5 transition active:scale-95 disabled:opacity-50 ${
                        active
                          ? "border-amber-400/70 bg-amber-400/18 text-amber-100"
                          : "border-white/8 bg-white/[0.03] text-white/65 hover:bg-white/[0.08]"
                      }`}
                    >
                      <MoodSticker mood={m} size={32} />
                      <span className="text-[10px] font-medium">{MOOD_LABELS[m][lang]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {todayQuestion.unlocked ? (
              <div className="mt-3 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{text.questionUnlocked}</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-amber-200">{me.name}</p>
                      {todayQuestion.myMood && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] text-white/85">
                          <MoodSticker mood={todayQuestion.myMood} size={20} />
                          {MOOD_LABELS[todayQuestion.myMood][lang]}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white/95">
                      {todayQuestion.myAnswer}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-sky-400/20 bg-sky-400/[0.07] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-sky-200">{partner.name}</p>
                      {todayQuestion.partnerMood && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] text-white/85">
                          <MoodSticker mood={todayQuestion.partnerMood} size={20} />
                          {MOOD_LABELS[todayQuestion.partnerMood][lang]}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white/95">
                      {todayQuestion.partnerAnswer}
                    </p>
                  </div>
                </div>
                <ReactionBar
                  targetType="question"
                  targetId={todayQuestion.id}
                  me={me}
                  partner={partner}
                  likes={archiveLikes}
                  comments={archiveComments}
                  lang={lang}
                  variant="dark"
                  onToggleLike={onToggleArchiveLike}
                  onAddComment={onAddArchiveComment}
                  onDeleteComment={onDeleteArchiveComment}
                />
              </div>
            ) : todayQuestion.myAnswer ? (
              <div className="mt-3 space-y-2.5">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-amber-200">{me.name}</p>
                    {todayQuestion.myMood && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] text-white/85">
                        <MoodSticker mood={todayQuestion.myMood} size={20} />
                        {MOOD_LABELS[todayQuestion.myMood][lang]}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-white/90">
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
      </section>

      {/* 2. Today's Missions */}
      <section className="card-rise space-y-3" style={{ animationDelay: "55ms" }}>
        <div className="flex items-center gap-2 px-1">
          <Sparkles className="h-4 w-4 text-sky-300" />
          <h2 className="text-sm font-semibold text-white">{text.missionSectionTitle}</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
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

                      {m.promptPhotoDataUrl && (
                        <div className="mt-2.5 overflow-hidden rounded-xl border border-white/12 bg-black/30">
                          <img
                            src={m.promptPhotoDataUrl}
                            alt={m.promptText}
                            className="aspect-[16/10] w-full object-cover"
                          />
                        </div>
                      )}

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
                            <div className="relative overflow-hidden rounded-xl border border-white/15 bg-black">
                              <img
                                src={previewPhoto}
                                alt="Preview"
                                className="aspect-[4/3] w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute bottom-2 right-2 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white"
                              >
                                {lang === "ko" ? "사진 바꾸기" : "Change"}
                              </button>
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
                            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white placeholder:text-white/35 focus:outline-none"
                          />

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCompleteId(null);
                                setPreviewPhoto(null);
                              }}
                              className="min-h-[44px] rounded-xl border border-white/12 px-3.5 text-xs text-white/75"
                            >
                              {text.close}
                            </button>
                            <button
                              type="button"
                              disabled={!previewPhoto || uploading}
                              onClick={() => handleSubmitProof(m.id)}
                              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-semibold text-zinc-950 disabled:opacity-45"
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
                className="flex min-h-[36px] items-center gap-1 rounded-full bg-white/8 px-3 text-[11px] font-medium text-sky-200 hover:bg-white/12"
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

              <input
                ref={promptPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePromptPhotoChange}
                className="hidden"
              />

              {promptPhotoDraft ? (
                <div className="flex items-center gap-2.5 rounded-2xl border border-sky-400/25 bg-sky-400/[0.08] p-2">
                  <img
                    src={promptPhotoDraft}
                    alt="Attached"
                    className="h-12 w-16 rounded-lg object-cover"
                  />
                  <span className="flex-1 text-xs text-sky-100">
                    {text.missionPromptPhotoAttached}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPromptPhotoDraft(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white/75"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => promptPhotoInputRef.current?.click()}
                  className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/15 bg-black/15 px-3 text-xs font-medium text-white/65 hover:border-sky-400/40 hover:text-sky-100"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{text.missionAttachPromptPhoto}</span>
                </button>
              )}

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
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/40 hover:bg-white/10 hover:text-rose-300"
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

      {/* 3. Unified Archive: Today's Missions + Q&A & Stickers + Voice Drops */}
      <section
        ref={archiveSectionRef}
        className="card-rise space-y-3"
        style={{ animationDelay: "105ms" }}
      >
        <div className="flex flex-col gap-2.5 px-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-white">{text.archiveSectionTitle}</h2>

          <div className="relative grid grid-cols-3 rounded-full border border-white/10 bg-black/30 p-1">
            <span
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-white/14 transition-transform duration-200 ease-out"
              style={{
                transform: `translate3d(${ARCHIVE_TAB_ORDER[archiveTab] * 100}%, 0, 0)`,
              }}
            />
            <button
              type="button"
              onClick={() => {
                setArchiveTab("missions");
                triggerHaptic(8);
              }}
              className={`relative z-10 min-h-[34px] truncate rounded-full px-2.5 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
                archiveTab === "missions" ? "text-amber-200" : "text-white/60"
              }`}
            >
              {text.archiveMissionsTab} ({completedMissions.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setArchiveTab("questions");
                triggerHaptic(8);
              }}
              className={`relative z-10 min-h-[34px] truncate rounded-full px-2.5 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
                archiveTab === "questions" ? "text-emerald-200" : "text-white/60"
              }`}
            >
              {text.archiveQuestionsTab} ({archivedQuestions.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setArchiveTab("voices");
                triggerHaptic(8);
              }}
              className={`relative z-10 min-h-[34px] truncate rounded-full px-2.5 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
                archiveTab === "voices" ? "text-sky-200" : "text-white/60"
              }`}
            >
              {text.archiveVoicesTab} ({voiceDrops.length})
            </button>
          </div>
        </div>

        {archiveTab === "missions" ? (
          completedMissions.length === 0 ? (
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
                const likeCount = archiveLikes.filter(
                  (l) => l.targetType === "mission" && l.targetId === m.id
                ).length;
                const commentCount = archiveComments.filter(
                  (c) => c.targetType === "mission" && c.targetId === m.id
                ).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setLightboxDragY(0);
                      setLightboxMission(m);
                    }}
                    className="group overflow-hidden rounded-2xl border border-white/12 bg-[#f5f3ee] p-2 pb-3 text-left text-zinc-900 shadow-lg transition hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-zinc-200">
                      {m.photoDataUrl && (
                        <img
                          src={m.photoDataUrl}
                          alt={m.promptText}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <p className="mt-2 line-clamp-1 text-xs font-semibold text-zinc-900">
                      {m.caption || m.promptText}
                    </p>
                    <p className="line-clamp-1 text-[10px] text-zinc-500">
                      {m.caption ? m.promptText : completer}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <p className="tabular-nums truncate text-[10px] font-medium text-zinc-500">
                        {completer} · {m.stampATime || m.dateKey}
                      </p>
                      {(likeCount > 0 || commentCount > 0) && (
                        <span className="tabular-nums flex shrink-0 items-center gap-1.5 text-[10px] font-semibold text-zinc-600">
                          {likeCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-rose-500">
                              <Heart className="h-2.5 w-2.5 fill-current" />
                              {likeCount}
                            </span>
                          )}
                          {commentCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-zinc-500">
                              <MessageCircle className="h-2.5 w-2.5" />
                              {commentCount}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    {m.stampBTime && (
                      <p className="tabular-nums truncate text-[10px] text-zinc-500">
                        {m.stampBTime}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )
        ) : archiveTab === "questions" ? (
          archivedQuestions.length === 0 ? (
            <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
              <svg width="68" height="54" viewBox="0 0 68 54" fill="none" aria-hidden="true">
                <rect x="6" y="10" width="56" height="36" rx="10" fill="#1A2236" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1.5" />
                <path d="M10 16l24 15 24-15" stroke="#F4A261" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="34" cy="30" r="6" fill="#34D399" fillOpacity="0.85" />
              </svg>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
                {text.questionPastEmpty}
              </p>
            </div>
          ) : (() => {
            const activeCalDate =
              selectedCalDate && archivedQuestions.some((q) => q.dateKey === selectedCalDate)
                ? selectedCalDate
                : archivedQuestions[0]?.dateKey || null;
            const selectedQuestion = activeCalDate
              ? archivedQuestions.find((q) => q.dateKey === activeCalDate) || null
              : null;

            const renderQuestionCard = (q: DailyQuestionEntry) => (
              <article key={q.id} className="surface-card rounded-3xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-[11px] font-semibold text-white/60">
                      {q.dateKey}
                    </span>
                    <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/65">
                      {q.category}
                    </span>
                  </div>
                  {q.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{lang === "ko" ? "공개됨" : "Unlocked"}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-0.5 text-[10px] font-medium text-white/60">
                      <Lock className="h-3 w-3" />
                      <span>{lang === "ko" ? "답변 대기" : "Waiting"}</span>
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm font-semibold leading-snug text-white">
                  {lang === "ko" ? q.questionKo : q.questionEn}
                </p>
                {showBothLangs && (
                  <p className="mt-1 text-xs text-white/55">
                    {lang === "ko" ? q.questionEn : q.questionKo}
                  </p>
                )}

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {/* My archived sticker & answer */}
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-amber-200">{me.name}</span>
                      {q.myMood && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
                          <MoodSticker mood={q.myMood} size={22} />
                          <span>{MOOD_LABELS[q.myMood][lang]}</span>
                        </span>
                      )}
                    </div>
                    {q.myAnswer ? (
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/90">
                        {q.myAnswer}
                      </p>
                    ) : (
                      <p className="mt-2 text-[11px] text-white/45">
                        {lang === "ko" ? "아직 답변을 남기지 않았어요" : "Not answered yet"}
                      </p>
                    )}
                  </div>

                  {/* Partner archived sticker & answer (sealed until unlocked) */}
                  {q.unlocked ? (
                    <div className="rounded-2xl border border-sky-400/20 bg-sky-400/[0.07] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-sky-200">
                          {partner.name}
                        </span>
                        {q.partnerMood && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
                            <MoodSticker mood={q.partnerMood} size={22} />
                            <span>{MOOD_LABELS[q.partnerMood][lang]}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/90">
                        {q.partnerAnswer}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-center rounded-2xl border border-dashed border-white/12 bg-black/20 p-3">
                      <span className="text-[11px] font-semibold text-sky-200/80">
                        {partner.name}
                      </span>
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/55">
                        <Lock className="h-3 w-3 shrink-0 text-amber-300/80" />
                        <span>
                          {q.partnerAnswered
                            ? lang === "ko"
                              ? "답변 완료 · 나도 답하면 공개돼요"
                              : "Answered · reply to reveal"
                            : lang === "ko"
                              ? "상대방 답변을 기다리는 중"
                              : "Waiting for partner's reply"}
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                {q.unlocked && (
                  <ReactionBar
                    targetType="question"
                    targetId={q.id}
                    me={me}
                    partner={partner}
                    likes={archiveLikes}
                    comments={archiveComments}
                    lang={lang}
                    variant="dark"
                    onToggleLike={onToggleArchiveLike}
                    onAddComment={onAddArchiveComment}
                    onDeleteComment={onDeleteArchiveComment}
                  />
                )}
              </article>
            );

            return (
              <div className="space-y-3">
                {/* Calendar / List switcher */}
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setQaViewMode("calendar");
                      triggerHaptic(8);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                      qaViewMode === "calendar"
                        ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200"
                        : "border-white/10 bg-white/[0.04] text-white/60 hover:text-white"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{lang === "ko" ? "스티커 달력" : "Calendar"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQaViewMode("list");
                      triggerHaptic(8);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                      qaViewMode === "list"
                        ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200"
                        : "border-white/10 bg-white/[0.04] text-white/60 hover:text-white"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>{lang === "ko" ? "전체 목록" : "List"}</span>
                  </button>
                </div>

                {qaViewMode === "calendar" ? (
                  <div className="space-y-3">
                    <MoodCalendar
                      questions={archivedQuestions}
                      todayDateKey={todayQuestion?.dateKey || myTime.dateKey}
                      selectedDateKey={activeCalDate}
                      lang={lang}
                      onSelectDate={(dateKey) => {
                        setSelectedCalDate(dateKey);
                        triggerHaptic(8);
                      }}
                    />
                    {selectedQuestion && renderQuestionCard(selectedQuestion)}
                  </div>
                ) : (
                  <div className="space-y-3">{archivedQuestions.map(renderQuestionCard)}</div>
                )}
              </div>
            );
          })()
        ) : voiceDrops.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
            <svg width="72" height="44" viewBox="0 0 72 44" fill="none" aria-hidden="true">
              <rect x="4" y="16" width="5" height="12" rx="2.5" fill="#7CB7E8" fillOpacity="0.4" />
              <rect x="14" y="10" width="5" height="24" rx="2.5" fill="#7CB7E8" fillOpacity="0.65" />
              <rect x="24" y="5" width="5" height="34" rx="2.5" fill="#F4A261" fillOpacity="0.85" />
              <rect x="34" y="12" width="5" height="20" rx="2.5" fill="#7CB7E8" fillOpacity="0.7" />
              <rect x="44" y="8" width="5" height="28" rx="2.5" fill="#7CB7E8" fillOpacity="0.55" />
              <rect x="54" y="14" width="5" height="16" rx="2.5" fill="#7CB7E8" fillOpacity="0.45" />
              <rect x="64" y="18" width="4" height="8" rx="2" fill="#7CB7E8" fillOpacity="0.3" />
            </svg>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
              {text.voiceArchiveEmpty}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {voiceDrops.map((drop) => {
              const isMine = drop.senderRole === me.role;
              const senderName = isMine ? me.name : partner.name;
              const isPlaying = playingVoiceId === drop.id;
              return (
                <div
                  key={drop.id}
                  className={`surface-card flex items-center gap-3 rounded-2xl p-3.5 transition ${
                    isMine ? "" : "border-sky-300/20 bg-sky-400/[0.06]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => togglePlayVoice(drop.id, drop.audioDataUrl)}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                      isMine ? "bg-white/15 text-white" : "bg-sky-400 text-zinc-950"
                    }`}
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">{senderName}</span>
                      <span className="tabular-nums rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-medium text-white/70">
                        {(drop.durationMs / 1000).toFixed(1)}s
                      </span>
                      {isPlaying && (
                        <span className="flex items-center gap-0.5">
                          {[0, 1, 2, 3].map((b) => (
                            <span
                              key={b}
                              className="animate-wave h-3 w-0.5 rounded-full bg-sky-300"
                              style={{ animationDelay: `${b * 0.12}s` }}
                            />
                          ))}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-white/85">
                      {drop.caption || (
                        <span className="inline-flex items-center gap-1 text-white/55">
                          <Volume2 className="h-3 w-3" />
                          {text.voiceTitle}
                        </span>
                      )}
                    </p>
                    <p className="tabular-nums mt-0.5 truncate text-[10px] text-white/45">
                      {drop.senderLocalTime}
                      {drop.partnerLocalTime ? ` · ${drop.partnerLocalTime}` : ""}
                    </p>
                  </div>

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => onDeleteVoiceDrop(drop.id)}
                      aria-label={text.delete}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/35 transition hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Polaroid Lightbox Modal with Heart & One-Line Comments */}
      {lightboxMission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
          onClick={() => setLightboxMission(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-[#f7f5f0] p-3.5 pb-5 text-zinc-900 shadow-2xl transition-transform"
            style={{
              transform: `translate3d(0, ${lightboxDragY}px, 0)`,
              opacity: Math.max(0.4, 1 - lightboxDragY / 280),
            }}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              dragStartRef.current = { y: e.touches[0].clientY, ts: Date.now() };
            }}
            onTouchMove={(e) => {
              if (!dragStartRef.current) return;
              const dy = e.touches[0].clientY - dragStartRef.current.y;
              if (dy > 0) setLightboxDragY(dy);
            }}
            onTouchEnd={() => {
              if (!dragStartRef.current) return;
              const dt = Math.max(1, Date.now() - dragStartRef.current.ts);
              const velocity = lightboxDragY / dt;
              if (lightboxDragY > 95 || velocity > 0.55) {
                triggerHaptic(10);
                setLightboxMission(null);
              }
              setLightboxDragY(0);
              dragStartRef.current = null;
            }}
          >
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-zinc-300" />
            <div className="mb-2 flex items-center justify-between">
              <span className="tabular-nums text-xs font-semibold text-zinc-500">
                {lightboxMission.dateKey}
              </span>
              <button
                type="button"
                onClick={() => setLightboxMission(null)}
                aria-label={text.close}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/10 text-zinc-700"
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
            <p className="mt-3 text-xs font-medium text-zinc-500">{lightboxMission.promptText}</p>
            {lightboxMission.caption && (
              <p className="mt-1 text-base font-semibold text-zinc-900">
                “{lightboxMission.caption}”
              </p>
            )}
            {lightboxMission.promptPhotoDataUrl && (
              <div className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-zinc-200/70 p-2">
                <img
                  src={lightboxMission.promptPhotoDataUrl}
                  alt="Mission reference"
                  className="h-11 w-14 rounded-lg object-cover"
                />
                <span className="text-[11px] font-medium text-zinc-600">
                  {lang === "ko" ? "미션 참고 사진" : "Mission reference photo"}
                </span>
              </div>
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

            <ReactionBar
              targetType="mission"
              targetId={lightboxMission.id}
              me={me}
              partner={partner}
              likes={archiveLikes}
              comments={archiveComments}
              lang={lang}
              variant="paper"
              defaultOpenComments={true}
              onToggleLike={onToggleArchiveLike}
              onAddComment={onAddArchiveComment}
              onDeleteComment={onDeleteArchiveComment}
            />
          </div>
        </div>
      )}
    </div>
  );
}
