"use client";

import { useState } from "react";
import { Heart, MessageCircle, Send, Trash2 } from "lucide-react";
import { triggerHaptic } from "@/lib/chime";
import type {
  AppLang,
  ArchiveCommentEntry,
  ArchiveLikeEntry,
  ArchiveTargetType,
  PartnerProfile,
} from "@/types/weehours";

export function ReactionBar({
  targetType,
  targetId,
  me,
  partner,
  likes,
  comments,
  lang,
  variant = "dark",
  defaultOpenComments = false,
  onToggleLike,
  onAddComment,
  onDeleteComment,
}: {
  targetType: ArchiveTargetType;
  targetId: string;
  me: PartnerProfile;
  partner: PartnerProfile;
  likes: ArchiveLikeEntry[];
  comments: ArchiveCommentEntry[];
  lang: AppLang;
  variant?: "dark" | "paper";
  defaultOpenComments?: boolean;
  onToggleLike: (targetType: ArchiveTargetType, targetId: string) => Promise<void>;
  onAddComment: (targetType: ArchiveTargetType, targetId: string, body: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(defaultOpenComments || comments.length > 0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const itemLikes = likes.filter((l) => l.targetType === targetType && l.targetId === targetId);
  const itemComments = comments.filter(
    (c) => c.targetType === targetType && c.targetId === targetId
  );
  const iLiked = itemLikes.some((l) => l.role === me.role);
  const partnerLiked = itemLikes.some((l) => l.role === partner.role);
  const isPaper = variant === "paper";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await onAddComment(targetType, targetId, clean);
      triggerHaptic(10);
      setDraft("");
      setOpen(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`mt-3 border-t pt-2.5 ${isPaper ? "border-zinc-300/80" : "border-white/8"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            void onToggleLike(targetType, targetId);
          }}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-95 ${
            iLiked
              ? isPaper
                ? "border-rose-400/60 bg-rose-500/15 text-rose-600"
                : "border-rose-400/50 bg-rose-500/18 text-rose-200"
              : isPaper
                ? "border-zinc-300 bg-white/80 text-zinc-600 hover:bg-white"
                : "border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.09]"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${iLiked ? "fill-current" : ""}`} />
          <span className="tabular-nums">{itemLikes.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
            isPaper
              ? "border-zinc-300 bg-white/80 text-zinc-600 hover:bg-white"
              : "border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.09]"
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {itemComments.length > 0
              ? itemComments.length
              : lang === "ko"
                ? "한 줄 코멘트"
                : "Comment"}
          </span>
        </button>

        {partnerLiked && (
          <span
            className={`text-[11px] font-medium ${isPaper ? "text-rose-600/85" : "text-rose-200/80"}`}
          >
            {lang === "ko" ? `${partner.name}님이 공감했어요` : `${partner.name} liked this`}
          </span>
        )}
      </div>

      {open && (
        <div className="mt-2.5 space-y-2">
          {itemComments.length > 0 && (
            <div className="space-y-1.5">
              {itemComments.map((cmt) => {
                const isMine = cmt.authorRole === me.role;
                const authorName = isMine ? me.name : partner.name;
                return (
                  <div
                    key={cmt.id}
                    className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                      isPaper
                        ? "bg-zinc-200/75 text-zinc-800"
                        : isMine
                          ? "bg-white/[0.05] text-white/90"
                          : "bg-sky-400/[0.09] text-white/95"
                    }`}
                  >
                    <p className="min-w-0 flex-1 break-words leading-relaxed">
                      <span
                        className={`mr-1.5 font-semibold ${
                          isPaper
                            ? isMine
                              ? "text-amber-700"
                              : "text-sky-700"
                            : isMine
                              ? "text-amber-200"
                              : "text-sky-200"
                        }`}
                      >
                        {authorName}
                      </span>
                      <span>{cmt.body}</span>
                    </p>
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => void onDeleteComment(cmt.id)}
                        aria-label={lang === "ko" ? "삭제" : "Delete"}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition ${
                          isPaper
                            ? "text-zinc-400 hover:bg-zinc-300/70 hover:text-rose-600"
                            : "text-white/35 hover:bg-white/10 hover:text-rose-300"
                        }`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={140}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                lang === "ko" ? "짧은 한 줄 코멘트 남기기..." : "Leave a quick one-line comment..."
              }
              className={`min-h-[38px] flex-1 rounded-xl border px-3 text-xs focus:outline-none ${
                isPaper
                  ? "border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500"
                  : "border-white/10 bg-black/30 text-white placeholder:text-white/35 focus:border-amber-400/60"
              }`}
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label={lang === "ko" ? "코멘트 남기기" : "Post comment"}
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-amber-400 text-zinc-950 transition hover:bg-amber-300 active:scale-95 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
