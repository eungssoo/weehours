"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Compass, Coffee, MapPin, Plus, Trash2, Utensils } from "lucide-react";
import { STARTER_BUCKET_ITEMS } from "@/data/presets";
import { triggerHaptic } from "@/lib/chime";
import { BUCKET_CATEGORY_LABELS, t } from "@/lib/i18n";
import type { AppLang, BucketCategory, BucketItemEntry, PartnerProfile } from "@/types/weehours";

const CATEGORIES: Array<BucketCategory | "all"> = ["all", "food", "places", "cozy", "adventure"];
const ADD_CATEGORIES: BucketCategory[] = ["food", "places", "cozy", "adventure"];

function CategoryIcon({ cat, className = "h-3.5 w-3.5" }: { cat: BucketCategory; className?: string }) {
  switch (cat) {
    case "food":
      return <Utensils className={className} />;
    case "places":
      return <MapPin className={className} />;
    case "cozy":
      return <Coffee className={className} />;
    case "adventure":
      return <Compass className={className} />;
  }
}

function SwipeableBucketRow({
  item,
  author,
  lang,
  onToggle,
  onDelete,
}: {
  item: BucketItemEntry;
  author: string;
  lang: AppLang;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const text = t(lang);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; locked: "h" | "v" | null; buzzed: boolean } | null>(
    null
  );

  const THRESHOLD = 68;

  return (
    <li className="relative overflow-hidden rounded-2xl">
      {/* Mount behind-row hint layer ONLY while actively swiping */}
      {dragging && dragX !== 0 && (
        <div
          className={`pointer-events-none absolute inset-0 flex items-center justify-between px-4 text-xs font-semibold ${
            dragX > 0 ? "bg-emerald-500/25 text-emerald-200" : "bg-rose-500/25 text-rose-200"
          }`}
        >
          <span className={dragX > 0 ? "opacity-100" : "opacity-0"}>
            {item.done
              ? lang === "ko"
                ? "미완료로"
                : "Mark undone"
              : lang === "ko"
                ? "완료!"
                : "Done!"}
          </span>
          <span className={dragX < 0 ? "opacity-100" : "opacity-0"}>{text.delete}</span>
        </div>
      )}

      <div
        className={`surface-card relative flex items-start gap-2 rounded-2xl p-2.5 pl-2 transition-transform ${
          item.done ? "opacity-65" : ""
        }`}
        style={{
          transform: `translate3d(${dragX}px, 0, 0)`,
          transitionDuration: dragging ? "0ms" : "200ms",
        }}
        onTouchStart={(e) => {
          startRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
            locked: null,
            buzzed: false,
          };
        }}
        onTouchMove={(e) => {
          const st = startRef.current;
          if (!st) return;
          const dx = e.touches[0].clientX - st.x;
          const dy = e.touches[0].clientY - st.y;
          if (!st.locked) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            st.locked = Math.abs(dx) > Math.abs(dy) * 1.3 ? "h" : "v";
          }
          if (st.locked !== "h") return;
          setDragging(true);
          const clamped = Math.max(-108, Math.min(108, dx));
          setDragX(clamped);
          if (!st.buzzed && Math.abs(clamped) >= THRESHOLD) {
            st.buzzed = true;
            triggerHaptic(12);
          }
        }}
        onTouchEnd={() => {
          const st = startRef.current;
          startRef.current = null;
          setDragging(false);
          if (st?.locked === "h") {
            if (dragX >= THRESHOLD) {
              onToggle();
            } else if (dragX <= -THRESHOLD) {
              onDelete();
            }
          }
          setDragX(0);
        }}
      >
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onToggle();
          }}
          aria-label={item.done ? "Uncheck" : "Complete"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-90"
        >
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-lg border transition ${
              item.done
                ? "border-emerald-400 bg-emerald-400 text-zinc-950"
                : "border-white/25 bg-black/25 hover:border-amber-400/70"
            }`}
          >
            {item.done && <Check className="h-4 w-4 stroke-[3]" />}
          </span>
        </button>

        <div className="min-w-0 flex-1 py-1.5">
          <p
            className={`text-sm font-medium leading-snug ${
              item.done ? "text-white/50 line-through" : "text-white"
            }`}
          >
            {item.title}
          </p>
          {item.note && (
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.note}</p>
          )}
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/45">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-white/70">
              <CategoryIcon cat={item.category} className="h-2.5 w-2.5" />
              {BUCKET_CATEGORY_LABELS[item.category][lang]}
            </span>
            <span>
              {lang === "ko"
                ? `${author} ${text.bucketAddedBy}`
                : `${text.bucketAddedBy} ${author}`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onDelete}
          aria-label={text.delete}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/35 transition hover:bg-white/10 hover:text-rose-300"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}

export function BucketTab({
  items,
  me,
  partner,
  lang,
  onAddBucket,
  onToggleBucket,
  onDeleteBucket,
}: {
  items: BucketItemEntry[];
  me: PartnerProfile;
  partner: PartnerProfile;
  lang: AppLang;
  onAddBucket: (title: string, category: BucketCategory, note: string) => Promise<void>;
  onToggleBucket: (id: string, done: boolean) => Promise<void>;
  onDeleteBucket: (item: BucketItemEntry) => Promise<void>;
}) {
  const text = t(lang);
  const [filter, setFilter] = useState<BucketCategory | "all">("all");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<BucketCategory>("places");
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const completedCount = items.filter((i) => i.done).length;
  const totalCount = items.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const visibleItems =
    filter === "all" ? items : items.filter((item) => item.category === filter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || adding) return;
    setAdding(true);
    try {
      await onAddBucket(title.trim(), category, note.trim());
      triggerHaptic(10);
      setTitle("");
      setNote("");
    } finally {
      setAdding(false);
    }
  };

  const handleAddStarter = async () => {
    const pick = STARTER_BUCKET_ITEMS[Math.floor(Math.random() * STARTER_BUCKET_ITEMS.length)];
    await onAddBucket(pick.title, pick.category, pick.note);
  };

  return (
    <div className="space-y-4">
      {/* Header Hero Card (Custom Vector Emblem, NO D-Day) */}
      <section className="surface-card relative overflow-hidden rounded-3xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white sm:text-lg">{text.bucketTitle}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{text.bucketSub}</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold text-amber-300">
                {completedCount}
              </span>
              <span className="tabular-nums text-xs text-white/55">
                / {totalCount} {text.bucketCompletedCount}
              </span>
            </div>
          </div>

          <svg width="86" height="68" viewBox="0 0 86 68" fill="none" className="shrink-0" aria-hidden="true">
            <rect x="6" y="14" width="46" height="46" rx="12" fill="#1D2538" stroke="#FFFFFF" strokeOpacity="0.14" />
            <rect x="34" y="8" width="46" height="46" rx="12" fill="#232D44" stroke="#F4A261" strokeOpacity="0.5" />
            <circle cx="57" cy="25" r="7" fill="#F4A261" fillOpacity="0.25" stroke="#F4A261" strokeWidth="2" />
            <path d="M57 22v6M54 25h6" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M44 42h26" stroke="#7CB7E8" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.8" />
            <path d="M16 32h10M16 40h12" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-sky-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* Quick Add Form */}
      <form onSubmit={handleSubmit} className="surface-card space-y-2.5 rounded-3xl p-4">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={text.bucketAddPlaceholder}
            className="min-h-[44px] flex-1 rounded-2xl border border-white/10 bg-black/30 px-3.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim() || adding}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-amber-400 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 active:scale-95 disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            <span>{text.bucketAddBtn}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ADD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`flex min-h-[38px] items-center gap-1 rounded-full border px-3 text-[11px] font-medium transition ${
                  category === cat
                    ? "border-amber-400/70 bg-amber-400/20 text-amber-100"
                    : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/[0.08]"
                }`}
              >
                <CategoryIcon cat={cat} className="h-3 w-3" />
                <span>{BUCKET_CATEGORY_LABELS[cat][lang]}</span>
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={text.bucketNotePlaceholder}
            className="min-h-[40px] min-w-[160px] flex-1 rounded-xl border border-white/8 bg-black/20 px-3 text-xs text-white placeholder:text-white/35 focus:border-white/25 focus:outline-none"
          />
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-medium transition ${
                active
                  ? "border-white/25 bg-white text-zinc-950"
                  : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"
              }`}
            >
              {BUCKET_CATEGORY_LABELS[cat][lang]}
            </button>
          );
        })}
      </div>

      {/* Swipeable Bucket List */}
      {visibleItems.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
          <svg width="64" height="56" viewBox="0 0 64 56" fill="none" aria-hidden="true">
            <rect x="10" y="8" width="44" height="40" rx="10" fill="#181F30" stroke="#F4A261" strokeOpacity="0.4" />
            <path d="M22 24h20M22 33h13" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="44" cy="36" r="8" fill="#F4A261" fillOpacity="0.22" stroke="#F4A261" strokeWidth="2" />
            <path d="M44 33v6M41 36h6" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
            {text.bucketEmpty}
          </p>
          <button
            type="button"
            onClick={handleAddStarter}
            className="mt-4 flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-amber-400/35 bg-amber-400/15 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{text.bucketEmptyCta}</span>
          </button>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {visibleItems.map((item) => {
            const author = item.addedBy === me.role ? me.name : partner.name;
            return (
              <SwipeableBucketRow
                key={item.id}
                item={item}
                author={author}
                lang={lang}
                onToggle={() => onToggleBucket(item.id, !item.done)}
                onDelete={() => onDeleteBucket(item)}
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}
