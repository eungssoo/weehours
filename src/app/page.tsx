"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Clock,
  CloudSun,
  RefreshCw,
  Settings,
  Share2,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { BucketTab } from "@/components/BucketTab";
import { SettingsModal } from "@/components/SettingsModal";
import { SkyTab } from "@/components/SkyTab";
import { SpaceGate } from "@/components/SpaceGate";
import { TodayTab } from "@/components/TodayTab";
import { pushBackHandler } from "@/lib/backStack";
import { runViewTransition, triggerHaptic } from "@/lib/chime";
import { t } from "@/lib/i18n";
import {
  getCurrentPushSubscribed,
  subscribeSpacePush,
  unsubscribeSpacePush,
} from "@/lib/pushClient";
import type {
  AppLang,
  AppTab,
  BucketCategory,
  BucketItemEntry,
  CityConfig,
  MoodId,
  PartnerRole,
  SignalTag,
  SpaceSnapshot,
  WeatherSnapshot,
} from "@/types/weehours";

const LS_SPACE_KEY = "weehours_space_code_v1";
const LS_ROLE_KEY = "weehours_role_v1";
const LS_PIN_KEY = "weehours_pin_v1";
const LS_LANG_KEY = "weehours_lang_v1";
const LS_CACHE_PREFIX = "weehours_snapshot_v1_";
const LS_WEATHER_PREFIX = "weehours_weather_v1_";

interface UndoToastState {
  message: string;
  onUndo?: () => void;
}

export default function WeeHoursPage() {
  const [mounted, setMounted] = useState(false);
  const [lang, setLang] = useState<AppLang>("ko");
  const [tab, setTab] = useState<AppTab>("sky");
  const [spaceCode, setSpaceCode] = useState<string>("");
  const [pin, setPin] = useState<string>("");
  const [role, setRole] = useState<PartnerRole>("a");
  const [needsRolePick, setNeedsRolePick] = useState(false);
  const [joinRoleChoice, setJoinRoleChoice] = useState<PartnerRole>("b");
  const [joinWakeTime, setJoinWakeTime] = useState("07:30");
  const [joinSleepTime, setJoinSleepTime] = useState("23:30");
  const [urlInitialCode, setUrlInitialCode] = useState("");

  const [snapshot, setSnapshot] = useState<SpaceSnapshot | null>(null);
  const [loadingSpace, setLoadingSpace] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const [weatherA, setWeatherA] = useState<WeatherSnapshot | null>(null);
  const [weatherB, setWeatherB] = useState<WeatherSnapshot | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, onUndo });
    toastTimerRef.current = setTimeout(() => setToast(null), onUndo ? 5000 : 2800);
  }, []);

  // Register Service Worker + check current Push subscription
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => getCurrentPushSubscribed())
        .then((sub) => setPushSubscribed(sub))
        .catch(() => {});
    }
  }, []);

  // Phase E: Pause 1s live clock & CSS animations when app is backgrounded/hidden
  useEffect(() => {
    let clockId: ReturnType<typeof setInterval> | null = null;

    const startClock = () => {
      if (clockId) clearInterval(clockId);
      setNow(new Date());
      clockId = setInterval(() => setNow(new Date()), 1000);
    };

    const stopClock = () => {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        document.documentElement.dataset.appIdle = "true";
        stopClock();
      } else {
        delete document.documentElement.dataset.appIdle;
        startClock();
      }
    };

    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stopClock();
      delete document.documentElement.dataset.appIdle;
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Pause background sky animations while modal covers screen
  useEffect(() => {
    if (settingsOpen || needsRolePick) {
      document.documentElement.dataset.modalOpen = "true";
    } else {
      delete document.documentElement.dataset.modalOpen;
    }
    return () => {
      delete document.documentElement.dataset.modalOpen;
    };
  }, [settingsOpen, needsRolePick]);

  // Hydrate settings + URL params + SWR cached snapshot
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramSpace = (params.get("space") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const paramTab = params.get("tab");
    if (paramTab === "sky" || paramTab === "today" || paramTab === "bucket") {
      setTab(paramTab);
    }

    const storedLang = localStorage.getItem(LS_LANG_KEY);
    if (storedLang === "ko" || storedLang === "en") {
      setLang(storedLang);
    } else if (typeof navigator !== "undefined" && !navigator.language.toLowerCase().startsWith("ko")) {
      setLang("en");
    }

    const storedCode = localStorage.getItem(LS_SPACE_KEY) || "";
    const storedRole = (localStorage.getItem(LS_ROLE_KEY) as PartnerRole) || "a";
    const storedPin = localStorage.getItem(LS_PIN_KEY) || "";

    if (paramSpace) {
      setUrlInitialCode(paramSpace);
      if (paramSpace === storedCode) {
        setSpaceCode(storedCode);
        setRole(storedRole);
        setPin(storedPin);
      } else {
        setSpaceCode(paramSpace);
        setRole("b");
        setJoinRoleChoice("b");
        setPin("");
        setNeedsRolePick(true);
      }
      const cached = localStorage.getItem(`${LS_CACHE_PREFIX}${paramSpace}`);
      if (cached) {
        try {
          setSnapshot(JSON.parse(cached) as SpaceSnapshot);
        } catch {
          // ignore
        }
      }
    } else if (storedCode) {
      setSpaceCode(storedCode);
      setRole(storedRole);
      setPin(storedPin);
      const cached = localStorage.getItem(`${LS_CACHE_PREFIX}${storedCode}`);
      if (cached) {
        try {
          setSnapshot(JSON.parse(cached) as SpaceSnapshot);
        } catch {
          // ignore
        }
      }
    }

    setOffline(!navigator.onLine);
    setMounted(true);
  }, []);

  // Sync URL query params with current space & tab
  useEffect(() => {
    if (!mounted) return;
    const url = new URL(window.location.href);
    if (spaceCode) {
      url.searchParams.set("space", spaceCode);
      url.searchParams.set("tab", tab);
    } else {
      url.searchParams.delete("space");
      url.searchParams.delete("tab");
    }
    window.history.replaceState({}, "", url.toString());
  }, [mounted, spaceCode, tab]);

  // Sequential back-stack + Esc shortcut
  useEffect(() => {
    if (!settingsOpen) return;
    const remove = pushBackHandler("settings-modal", () => {
      setSettingsOpen(false);
      return true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      remove();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (tab === "sky") return;
    return pushBackHandler("tab-return", () => {
      runViewTransition(() => setTab("sky"));
      return true;
    });
  }, [tab]);

  // Fetch space snapshot (SWR: never blank existing UI!)
  const fetchSpace = useCallback(
    async (codeToLoad: string, roleToUse: PartnerRole, pinToUse: string, silent = false) => {
      if (!codeToLoad) return;
      if (!silent) setLoadingSpace(true);
      setLoadError(null);
      setGateError(null);
      try {
        const res = await fetch(
          `/api/space?code=${encodeURIComponent(codeToLoad)}&role=${roleToUse}&pin=${encodeURIComponent(pinToUse)}`,
          { cache: "no-store" }
        );
        if (res.status === 403) {
          setGateError(lang === "ko" ? "비밀번호(PIN)가 필요하거나 일치하지 않아요." : "PIN required or incorrect.");
          setSnapshot(null);
          setSpaceCode("");
          return;
        }
        if (res.status === 404) {
          setGateError(lang === "ko" ? "해당 초대 코드의 공간을 찾지 못했어요." : "Space code not found.");
          setSnapshot(null);
          setSpaceCode("");
          return;
        }
        if (!res.ok) throw new Error("LOAD_FAILED");
        const data = (await res.json()) as { snapshot: SpaceSnapshot };
        setSnapshot(data.snapshot);
        localStorage.setItem(LS_SPACE_KEY, codeToLoad);
        localStorage.setItem(LS_PIN_KEY, pinToUse);
        localStorage.setItem(`${LS_CACHE_PREFIX}${codeToLoad}`, JSON.stringify(data.snapshot));
      } catch {
        if (!silent) setLoadError(t(lang).loadError);
      } finally {
        if (!silent) setLoadingSpace(false);
      }
    },
    [lang]
  );

  // Trigger fetch on mount/space change + gentle 25s background sync + online recovery + BroadcastChannel
  useEffect(() => {
    if (!mounted || !spaceCode) return;
    fetchSpace(spaceCode, role, pin, Boolean(snapshot));

    const poll = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        fetchSpace(spaceCode, role, pin, true);
      }
    }, 25_000);

    const onOnline = () => {
      setOffline(false);
      fetchSpace(spaceCode, role, pin, true);
    };
    const onOffline = () => setOffline(true);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("weehours_sync");
      channelRef.current = bc;
      bc.onmessage = (ev) => {
        if (ev.data?.code === spaceCode && ev.data?.snapshot) {
          setSnapshot(ev.data.snapshot as SpaceSnapshot);
        }
      };
    }

    return () => {
      clearInterval(poll);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      channelRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, spaceCode, role, pin]);

  // Fetch Open-Meteo weather for both cities with localStorage SWR
  useEffect(() => {
    if (!snapshot) return;
    const loadCityWeather = async (
      city: CityConfig,
      setter: (w: WeatherSnapshot) => void
    ) => {
      const cacheKey = `${LS_WEATHER_PREFIX}${city.lat.toFixed(2)}_${city.lon.toFixed(2)}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as WeatherSnapshot;
          setter(parsed);
          if (Date.now() - parsed.fetchedAt < 10 * 60_000) return;
        } catch {
          // ignore
        }
      }
      try {
        const res = await fetch(
          `/api/weather?lat=${city.lat}&lon=${city.lon}&tz=${encodeURIComponent(city.tz)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { weather?: WeatherSnapshot };
        if (data.weather) {
          setter(data.weather);
          localStorage.setItem(cacheKey, JSON.stringify(data.weather));
        }
      } catch {
        // ignore offline weather failure
      }
    };

    loadCityWeather(snapshot.partnerA.city, setWeatherA);
    loadCityWeather(snapshot.partnerB.city, setWeatherB);
  }, [
    snapshot?.partnerA.city.lat,
    snapshot?.partnerA.city.lon,
    snapshot?.partnerB.city.lat,
    snapshot?.partnerB.city.lon,
  ]);

  const commitSnapshot = useCallback((next: SpaceSnapshot) => {
    setSnapshot(next);
    localStorage.setItem(`${LS_CACHE_PREFIX}${next.code}`, JSON.stringify(next));
    channelRef.current?.postMessage({ code: next.code, snapshot: next });
  }, []);

  const postAction = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      const res = await fetch("/api/space", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          code: spaceCode,
          role,
          pin,
          ...payload,
        }),
      });
      if (!res.ok) {
        throw new Error(`ACTION_FAILED_${res.status}`);
      }
      const data = (await res.json()) as { snapshot?: SpaceSnapshot; pushSent?: number };
      if (data.snapshot) commitSnapshot(data.snapshot);
      return data;
    },
    [spaceCode, role, pin, commitSnapshot]
  );

  const handleChangeLang = (next: AppLang) => {
    setLang(next);
    localStorage.setItem(LS_LANG_KEY, next);
  };

  const handleChangeRole = (next: PartnerRole) => {
    setRole(next);
    localStorage.setItem(LS_ROLE_KEY, next);
    setNeedsRolePick(false);
  };

  const handleConfirmJoinProfile = async () => {
    handleChangeRole(joinRoleChoice);
    try {
      const schedulePayload =
        joinRoleChoice === "a"
          ? { wakeA: joinWakeTime, sleepA: joinSleepTime }
          : { wakeB: joinWakeTime, sleepB: joinSleepTime };
      await fetch("/api/space", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          code: spaceCode,
          role: joinRoleChoice,
          pin,
          ...schedulePayload,
        }),
      }).then(async (r) => {
        if (r.ok) {
          const data = (await r.json()) as { snapshot?: SpaceSnapshot };
          if (data.snapshot) commitSnapshot(data.snapshot);
        }
      });
    } catch {
      // ignore non-fatal
    }
  };

  const handleTogglePush = async () => {
    if (!spaceCode || pushBusy) return;
    setPushBusy(true);
    try {
      if (pushSubscribed) {
        await unsubscribeSpacePush({ spaceCode, role, pin });
        setPushSubscribed(false);
        showToast(lang === "ko" ? "시그널 알림을 껐어요" : "Signal alerts turned off");
      } else {
        const res = await subscribeSpacePush({ spaceCode, role, pin, lang });
        if (res.ok) {
          setPushSubscribed(true);
          triggerHaptic(14);
          showToast(t(lang).pushSubscribedToast);
        } else if (res.reason === "ios_install") {
          showToast(t(lang).pushIosHint);
        } else if (res.reason === "denied") {
          showToast(t(lang).pushDenied);
        } else {
          showToast(t(lang).actionErrorToast);
        }
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleCreateSpace = async (payload: {
    nameA: string;
    nameB: string;
    pin: string;
    wakeA: string;
    sleepA: string;
  }) => {
    setLoadingSpace(true);
    setGateError(null);
    try {
      const res = await fetch("/api/space", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_space", ...payload }),
      });
      if (!res.ok) throw new Error("CREATE_FAILED");
      const data = (await res.json()) as { code: string; snapshot: SpaceSnapshot };
      setSpaceCode(data.code);
      setRole("a");
      setPin(payload.pin);
      localStorage.setItem(LS_SPACE_KEY, data.code);
      localStorage.setItem(LS_ROLE_KEY, "a");
      localStorage.setItem(LS_PIN_KEY, payload.pin);
      commitSnapshot(data.snapshot);
      showToast(lang === "ko" ? `공간 ${data.code} 생성 완료` : `Space ${data.code} created`);
    } catch {
      setGateError(lang === "ko" ? "공간을 만들지 못했어요. 다시 시도해 주세요." : "Could not create space.");
    } finally {
      setLoadingSpace(false);
    }
  };

  const handleJoinSpace = async (codeInput: string, pinInput: string) => {
    setSpaceCode(codeInput);
    setPin(pinInput);
    setRole("b");
    setJoinRoleChoice("b");
    localStorage.setItem(LS_ROLE_KEY, "b");
    setNeedsRolePick(true);
    await fetchSpace(codeInput, "b", pinInput, false);
  };

  const handleShareInvite = async () => {
    if (!spaceCode) return;
    const inviteUrl = `${window.location.origin}/?space=${spaceCode}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "WeeHours",
          text:
            lang === "ko"
              ? `WeeHours 둘만의 공간 초대 (${spaceCode})`
              : `Join our WeeHours space (${spaceCode})`,
          url: inviteUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported -> fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast(t(lang).copiedLink);
    } catch {
      showToast(spaceCode);
    }
  };

  const handleLeaveSpace = () => {
    setSettingsOpen(false);
    setSpaceCode("");
    setSnapshot(null);
    setPin("");
    localStorage.removeItem(LS_SPACE_KEY);
    localStorage.removeItem(LS_PIN_KEY);
  };

  // Optimistic actions
  const handleSendSignal = async (localDate: string, tag: SignalTag) => {
    if (!snapshot) return;
    const prev = snapshot;
    const optimistic = {
      id: `sig_opt_${Date.now()}`,
      senderRole: role,
      localDate,
      tag,
      createdAt: Date.now(),
    };
    commitSnapshot({ ...snapshot, signals: [optimistic, ...snapshot.signals] });
    try {
      const res = await postAction("send_signal", { localDate, tag });
      showToast(res.pushSent && res.pushSent > 0 ? t(lang).pushSentNotice : t(lang).signalSentToday);
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleSetQuestionMood = async (questionId: string, mood: MoodId) => {
    if (!snapshot || !snapshot.todayQuestion) return;
    const prev = snapshot;
    commitSnapshot({
      ...snapshot,
      todayQuestion: {
        ...snapshot.todayQuestion,
        myMood: mood,
      },
    });
    try {
      await postAction("set_question_mood", { questionId, mood });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleAddBucket = async (title: string, category: BucketCategory, note: string) => {
    if (!snapshot) return;
    const prev = snapshot;
    const optimistic: BucketItemEntry = {
      id: `bkt_opt_${Date.now()}`,
      title,
      category,
      note,
      addedBy: role,
      done: false,
      doneAt: null,
      createdAt: Date.now(),
    };
    commitSnapshot({ ...snapshot, bucketItems: [optimistic, ...snapshot.bucketItems] });
    try {
      await postAction("add_bucket", { title, category, note });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleToggleBucket = async (id: string, done: boolean) => {
    if (!snapshot) return;
    const prev = snapshot;
    commitSnapshot({
      ...snapshot,
      bucketItems: snapshot.bucketItems.map((item) =>
        item.id === id ? { ...item, done, doneAt: done ? Date.now() : null } : item
      ),
    });
    try {
      await postAction("toggle_bucket", { id, done });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleDeleteBucket = async (item: BucketItemEntry) => {
    if (!snapshot) return;
    const prev = snapshot;
    commitSnapshot({
      ...snapshot,
      bucketItems: snapshot.bucketItems.filter((b) => b.id !== item.id),
    });
    showToast(t(lang).bucketDeletedUndo, async () => {
      commitSnapshot(prev);
      await postAction("add_bucket", {
        id: item.id,
        title: item.title,
        category: item.category,
        note: item.note,
      }).catch(() => {});
    });
    try {
      await postAction("delete_bucket", { id: item.id });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleAssignMission = async (
    promptText: string,
    dateKey: string,
    promptPhotoDataUrl?: string | null
  ) => {
    if (!snapshot) return;
    const prev = snapshot;
    const targetRole: PartnerRole = role === "a" ? "b" : "a";
    const optimistic = {
      id: `msn_opt_${Date.now()}`,
      dateKey,
      targetRole,
      authorRole: role,
      promptText,
      promptPhotoDataUrl: promptPhotoDataUrl || null,
      photoDataUrl: null,
      caption: "",
      stampATime: "",
      stampAWeather: "",
      stampBTime: "",
      stampBWeather: "",
      completedAt: null,
      createdAt: Date.now(),
    };
    commitSnapshot({ ...snapshot, missions: [optimistic, ...snapshot.missions] });
    showToast(t(lang).savedToast);
    try {
      await postAction("assign_mission", { promptText, dateKey, promptPhotoDataUrl });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleDeleteMission = async (missionId: string) => {
    if (!snapshot) return;
    const prev = snapshot;
    const removed = snapshot.missions.find((m) => m.id === missionId);
    commitSnapshot({
      ...snapshot,
      missions: snapshot.missions.filter((m) => m.id !== missionId),
    });
    if (removed) {
      showToast(t(lang).missionDeletedUndo, async () => {
        commitSnapshot(prev);
        await postAction("assign_mission", {
          promptText: removed.promptText,
          dateKey: removed.dateKey,
          promptPhotoDataUrl: removed.promptPhotoDataUrl,
        }).catch(() => {});
      });
    }
    try {
      await postAction("delete_mission", { missionId });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleAnswerQuestion = async (
    questionId: string,
    answerText: string,
    mood?: MoodId | null
  ) => {
    if (!snapshot || !snapshot.todayQuestion) return;
    const prev = snapshot;
    commitSnapshot({
      ...snapshot,
      todayQuestion: {
        ...snapshot.todayQuestion,
        myAnswer: answerText,
        myAnsweredAt: Date.now(),
        myMood: mood ?? snapshot.todayQuestion.myMood,
      },
    });
    try {
      await postAction("answer_question", { questionId, answerText, mood });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  const handleDeleteVoiceDrop = async (id: string) => {
    if (!snapshot) return;
    const prev = snapshot;
    commitSnapshot({
      ...snapshot,
      voiceDrops: snapshot.voiceDrops.filter((v) => v.id !== id),
    });
    try {
      await postAction("delete_voice_drop", { id });
    } catch {
      commitSnapshot(prev);
      showToast(t(lang).actionErrorToast);
    }
  };

  if (!mounted) {
    return <div className="min-h-[100dvh] bg-[#090b10]" />;
  }

  if (!spaceCode || (!snapshot && gateError)) {
    return (
      <SpaceGate
        lang={lang}
        onChangeLang={handleChangeLang}
        initialCode={urlInitialCode}
        onCreateSpace={handleCreateSpace}
        onJoinSpace={handleJoinSpace}
        errorText={gateError}
        busy={loadingSpace}
      />
    );
  }

  const text = t(lang);

  if (!snapshot) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        {loadError ? (
          <>
            <p className="text-sm text-white/80">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchSpace(spaceCode, role, pin, false)}
              className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-amber-400 px-5 text-sm font-semibold text-zinc-950"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{text.retry}</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/30 border-t-amber-400" />
            <p className="text-xs text-white/60">WeeHours</p>
          </div>
        )}
      </div>
    );
  }

  const me = role === "a" ? snapshot.partnerA : snapshot.partnerB;
  const partner = role === "a" ? snapshot.partnerB : snapshot.partnerA;
  const weatherMe = role === "a" ? weatherA : weatherB;
  const weatherPartner = role === "a" ? weatherB : weatherA;

  const pendingMissionForMeCount = snapshot.missions.filter(
    (m) => m.targetRole === role && !m.completedAt
  ).length;
  const questionNeedsMyAnswer = Boolean(
    snapshot.todayQuestion && !snapshot.todayQuestion.myAnswer
  );
  const todayBadgeCount = pendingMissionForMeCount + (questionNeedsMyAnswer ? 1 : 0);

  const switchTab = (next: AppTab) => {
    if (next === tab) return;
    triggerHaptic(8);
    runViewTransition(() => setTab(next));
  };

  return (
    <div className="app-shell mx-auto flex max-w-3xl flex-col px-4 pt-3 sm:px-6">
      {/* Compact Header */}
      <header className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="WeeHours" className="h-8 w-8 rounded-xl shadow" />
          <div>
            <h1 className="text-base font-bold leading-none tracking-tight text-white">
              WeeHours
            </h1>
            <p className="tabular-nums mt-0.5 text-[11px] text-white/45">{snapshot.code}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleChangeLang(lang === "ko" ? "en" : "ko")}
            className="min-h-[40px] rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white/80 hover:bg-white/[0.09]"
          >
            {lang === "ko" ? "EN" : "한"}
          </button>
          <button
            type="button"
            onClick={handleShareInvite}
            aria-label={text.shareSpace}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-white/85 hover:bg-white/[0.09]"
          >
            <Share2 className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">{text.shareSpace}</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={text.settings}
            className="flex h-[40px] w-[40px] items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.09]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Offline Banner */}
      {offline && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-100">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{text.offlineBanner}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {tab === "sky" && (
          <SkyTab
            me={me}
            partner={partner}
            weatherMe={weatherMe}
            weatherPartner={weatherPartner}
            signals={snapshot.signals}
            voiceDrops={snapshot.voiceDrops}
            now={now}
            lang={lang}
            pushSubscribed={pushSubscribed}
            pushBusy={pushBusy}
            onTogglePush={handleTogglePush}
            onOpenSchedule={() => setSettingsOpen(true)}
            onSendSignal={handleSendSignal}
            onAddVoiceDrop={async (payload) => {
              await postAction("add_voice_drop", payload);
              showToast(text.savedToast);
            }}
            onDeleteVoiceDrop={handleDeleteVoiceDrop}
          />
        )}

        {tab === "today" && (
          <TodayTab
            me={me}
            partner={partner}
            weatherMe={weatherMe}
            weatherPartner={weatherPartner}
            missions={snapshot.missions}
            todayQuestion={snapshot.todayQuestion}
            pastQuestions={snapshot.pastQuestions}
            now={now}
            lang={lang}
            onAssignMission={handleAssignMission}
            onCompleteMission={async (missionId, payload) => {
              await postAction("complete_mission", { missionId, ...payload });
              showToast(text.savedToast);
            }}
            onDeleteMission={handleDeleteMission}
            onSetQuestionMood={handleSetQuestionMood}
            onAnswerQuestion={handleAnswerQuestion}
            onRefreshQuestion={async () => {
              await postAction("refresh_question");
            }}
          />
        )}

        {tab === "bucket" && (
          <BucketTab
            items={snapshot.bucketItems}
            me={me}
            partner={partner}
            lang={lang}
            onAddBucket={handleAddBucket}
            onToggleBucket={handleToggleBucket}
            onDeleteBucket={handleDeleteBucket}
          />
        )}
      </main>

      {/* Bottom 3-Tab Navigation */}
      <nav
        aria-label="Primary"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0c1018]/92 backdrop-blur-xl"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 px-3 py-2">
          <button
            type="button"
            onClick={() => switchTab("sky")}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium transition ${
              tab === "sky" ? "text-amber-300" : "text-white/50 hover:text-white/80"
            }`}
          >
            <CloudSun className="h-5 w-5" />
            <span>{text.tabSky}</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab("today")}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium transition ${
              tab === "today" ? "text-amber-300" : "text-white/50 hover:text-white/80"
            }`}
          >
            <div className="relative">
              <Sparkles className="h-5 w-5" />
              {todayBadgeCount > 0 && (
                <span className="tabular-nums absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-zinc-950">
                  {todayBadgeCount}
                </span>
              )}
            </div>
            <span>{text.tabToday}</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab("bucket")}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium transition ${
              tab === "bucket" ? "text-amber-300" : "text-white/50 hover:text-white/80"
            }`}
          >
            <CheckSquare className="h-5 w-5" />
            <span>{text.tabBucket}</span>
          </button>
        </div>
      </nav>

      {/* Role + Average Wake/Sleep Schedule Picker when joining via Invite Link */}
      {needsRolePick && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-white/12 bg-[#111520] p-5 shadow-2xl">
            <h2 className="text-center text-base font-semibold text-white">{text.pickWhoYouAre}</h2>
            <p className="mt-1 text-center text-xs text-[var(--text-secondary)]">
              {text.pickWhoHint}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setJoinRoleChoice("a");
                  setJoinWakeTime(snapshot.partnerA.wakeTime);
                  setJoinSleepTime(snapshot.partnerA.sleepTime);
                }}
                className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border p-3 text-white transition ${
                  joinRoleChoice === "a"
                    ? "border-amber-400 bg-amber-400/20"
                    : "border-white/10 bg-white/[0.04]"
                }`}
              >
                <span className="text-sm font-bold">{snapshot.partnerA.name}</span>
                <span className="mt-1 text-[11px] text-white/65">
                  {snapshot.partnerA.city.name.split(",")[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setJoinRoleChoice("b");
                  setJoinWakeTime(snapshot.partnerB.wakeTime);
                  setJoinSleepTime(snapshot.partnerB.sleepTime);
                }}
                className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border p-3 text-white transition ${
                  joinRoleChoice === "b"
                    ? "border-sky-400 bg-sky-400/20"
                    : "border-white/10 bg-white/[0.04]"
                }`}
              >
                <span className="text-sm font-bold">{snapshot.partnerB.name}</span>
                <span className="mt-1 text-[11px] text-white/65">
                  {snapshot.partnerB.city.name.split(",")[0]}
                </span>
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-white/8 bg-black/25 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <span>{text.scheduleTitle}</span>
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-white/55">
                  {text.wakeTimeLabel}
                  <input
                    type="time"
                    value={joinWakeTime}
                    onChange={(e) => setJoinWakeTime(e.target.value)}
                    className="tabular-nums mt-1 min-h-[42px] w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white"
                  />
                </label>
                <label className="block text-[11px] text-white/55">
                  {text.sleepTimeLabel}
                  <input
                    type="time"
                    value={joinSleepTime}
                    onChange={(e) => setJoinSleepTime(e.target.value)}
                    className="tabular-nums mt-1 min-h-[42px] w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmJoinProfile}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-amber-400 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-[0.98]"
            >
              {text.joinBtn}
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        spaceCode={snapshot.code}
        role={role}
        lang={lang}
        partnerA={snapshot.partnerA}
        partnerB={snapshot.partnerB}
        pushSubscribed={pushSubscribed}
        pushBusy={pushBusy}
        onTogglePush={handleTogglePush}
        onClose={() => setSettingsOpen(false)}
        onChangeRole={handleChangeRole}
        onChangeLang={handleChangeLang}
        onSaveProfiles={async (payload) => {
          await postAction("update_profile", payload);
          showToast(text.savedToast);
        }}
        onCopyInvite={handleShareInvite}
        onLeaveSpace={handleLeaveSpace}
      />

      {/* Undo / Status Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-zinc-900/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl backdrop-blur-md">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onUndo;
                setToast(null);
                fn?.();
              }}
              className="shrink-0 font-semibold text-amber-300 hover:text-amber-200"
            >
              {text.undo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
