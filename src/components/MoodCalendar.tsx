"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AppLang, DailyQuestionEntry } from "@/types/weehours";
import { MoodSticker } from "./MoodStickers";

const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MoodCalendar({
  questions,
  todayDateKey,
  selectedDateKey,
  lang,
  onSelectDate,
}: {
  questions: DailyQuestionEntry[];
  todayDateKey: string;
  selectedDateKey: string | null;
  lang: AppLang;
  onSelectDate: (dateKey: string) => void;
}) {
  const initialDate = useMemo(() => {
    const ref = selectedDateKey || todayDateKey;
    const m = /^(\d{4})-(\d{2})/.exec(ref);
    if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  }, [selectedDateKey, todayDateKey]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  const byDate = useMemo(() => {
    const map = new Map<string, DailyQuestionEntry>();
    for (const q of questions) {
      map.set(q.dateKey, q);
    }
    return map;
  }, [questions]);

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();

  const cells: Array<{ day: number | null; dateKey: string | null }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, dateKey: null });
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({
      day: d,
      dateKey: `${viewYear}-${pad(viewMonth + 1)}-${pad(d)}`,
    });
  }

  const monthLabel =
    lang === "ko"
      ? `${viewYear}년 ${viewMonth + 1}월`
      : new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
          new Date(Date.UTC(viewYear, viewMonth, 1))
        );

  const goPrev = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const weekdays = lang === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN;

  return (
    <div className="surface-card rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={goPrev}
          aria-label={lang === "ko" ? "이전 달" : "Previous month"}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.1]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="tabular-nums text-sm font-semibold text-white">{monthLabel}</span>
        <button
          type="button"
          onClick={goNext}
          aria-label={lang === "ko" ? "다음 달" : "Next month"}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.1]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-white/45">
        {weekdays.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.dateKey) {
            return <div key={`empty-${idx}`} className="min-h-[54px]" />;
          }
          const entry = byDate.get(cell.dateKey);
          const isToday = cell.dateKey === todayDateKey;
          const isSelected = cell.dateKey === selectedDateKey;
          const hasStickers = Boolean(entry?.myMood || (entry?.unlocked && entry?.partnerMood));
          const hasActivity = Boolean(entry);

          return (
            <button
              key={cell.dateKey}
              type="button"
              disabled={!hasActivity}
              onClick={() => cell.dateKey && onSelectDate(cell.dateKey)}
              className={`flex min-h-[56px] flex-col items-center justify-between rounded-2xl border p-1 transition ${
                isSelected
                  ? "border-amber-400/80 bg-amber-400/18"
                  : hasActivity
                    ? "border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]"
                    : "border-transparent bg-white/[0.015] opacity-45"
              } ${isToday && !isSelected ? "ring-1 ring-sky-400/55" : ""}`}
            >
              <span
                className={`tabular-nums text-[10px] font-semibold leading-none ${
                  isToday ? "text-sky-300" : hasActivity ? "text-white/90" : "text-white/45"
                }`}
              >
                {cell.day}
              </span>

              <div className="flex min-h-[26px] items-center justify-center -space-x-1">
                {entry?.myMood && <MoodSticker mood={entry.myMood} size={22} />}
                {entry?.unlocked && entry?.partnerMood && (
                  <MoodSticker mood={entry.partnerMood} size={22} />
                )}
                {!hasStickers && entry && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      entry.unlocked ? "bg-emerald-400" : "bg-amber-300/70"
                    }`}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-center text-[11px] text-white/45">
        {lang === "ko"
          ? "스티커가 찍힌 날짜를 누르면 그날의 1질문과 답변이 아래에 열려요."
          : "Tap a stamped day to view that day's question, stickers, and replies below."}
      </p>
    </div>
  );
}
