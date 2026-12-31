import { NextRequest, NextResponse } from "next/server";
import {
  addArchiveComment,
  addBucketItem,
  addVoiceDrop,
  answerDailyQuestion,
  assignMorningMission,
  completeMorningMission,
  createSpace,
  deleteArchiveComment,
  deleteBucketItem,
  deleteMission,
  deleteVoiceDrop,
  getSpaceSnapshot,
  normalizeSpaceCode,
  refreshTodayQuestion,
  sendDailySignal,
  setDailyQuestionMood,
  toggleArchiveLike,
  toggleBucketItem,
  updateSpaceProfiles,
  verifySpaceAccess,
} from "@/lib/spaceStore";
import type {
  ArchiveTargetType,
  BucketCategory,
  CityConfig,
  MoodId,
  PartnerRole,
  SignalTag,
} from "@/types/weehours";

function parseRole(raw: unknown): PartnerRole {
  return raw === "b" ? "b" : "a";
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = normalizeSpaceCode(searchParams.get("code") || "");
    const role = parseRole(searchParams.get("role"));
    const pin = searchParams.get("pin") || "";
    const isPing = searchParams.get("ping") === "1";

    if (!code) {
      return NextResponse.json({ error: "INVALID_CODE" }, { status: 400 });
    }

    const access = await verifySpaceAccess(code, pin);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    if (isPing) {
      return NextResponse.json(
        { updatedAt: access.space.updated_at },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const snapshot = await getSpaceSnapshot(code, role, pin);
    if (!snapshot) {
      return NextResponse.json({ error: "SPACE_NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ snapshot }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/space error:", err);
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");

    if (action === "create_space") {
      const result = await createSpace({
        nameA: String(body.nameA || "Me"),
        nameB: String(body.nameB || "Her"),
        pin: String(body.pin || ""),
        cityA: body.cityA as CityConfig | undefined,
        cityB: body.cityB as CityConfig | undefined,
        wakeA: typeof body.wakeA === "string" ? body.wakeA : undefined,
        sleepA: typeof body.sleepA === "string" ? body.sleepA : undefined,
        wakeB: typeof body.wakeB === "string" ? body.wakeB : undefined,
        sleepB: typeof body.sleepB === "string" ? body.sleepB : undefined,
      });
      return NextResponse.json(result, { status: 201 });
    }

    const code = normalizeSpaceCode(String(body.code || ""));
    const role = parseRole(body.role);
    const pin = String(body.pin || "");

    const access = await verifySpaceAccess(code, pin);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    let meta: Record<string, unknown> = {};

    switch (action) {
      case "update_profile":
        await updateSpaceProfiles(code, {
          nameA: typeof body.nameA === "string" ? body.nameA : undefined,
          nameB: typeof body.nameB === "string" ? body.nameB : undefined,
          cityA: body.cityA as CityConfig | undefined,
          cityB: body.cityB as CityConfig | undefined,
          wakeA: typeof body.wakeA === "string" ? body.wakeA : undefined,
          sleepA: typeof body.sleepA === "string" ? body.sleepA : undefined,
          wakeB: typeof body.wakeB === "string" ? body.wakeB : undefined,
          sleepB: typeof body.sleepB === "string" ? body.sleepB : undefined,
        });
        break;

      case "send_signal": {
        const res = await sendDailySignal(
          code,
          role,
          String(body.localDate || ""),
          String(body.tag || "thinking") as SignalTag,
          typeof body.message === "string" ? body.message : ""
        );
        meta = res;
        break;
      }

      case "add_voice_drop":
        await addVoiceDrop(code, role, {
          audioDataUrl: String(body.audioDataUrl || ""),
          durationMs: Number(body.durationMs || 0),
          caption: String(body.caption || ""),
          senderLocalTime: String(body.senderLocalTime || ""),
          partnerLocalTime: String(body.partnerLocalTime || ""),
        });
        break;

      case "delete_voice_drop":
        await deleteVoiceDrop(code, String(body.id || ""));
        break;

      case "assign_mission":
        await assignMorningMission(
          code,
          role,
          String(body.promptText || ""),
          String(body.dateKey || ""),
          typeof body.promptPhotoDataUrl === "string" ? body.promptPhotoDataUrl : null
        );
        break;

      case "complete_mission":
        await completeMorningMission(code, String(body.missionId || ""), {
          photoDataUrl: String(body.photoDataUrl || ""),
          caption: String(body.caption || ""),
          stampATime: String(body.stampATime || ""),
          stampAWeather: String(body.stampAWeather || ""),
          stampBTime: String(body.stampBTime || ""),
          stampBWeather: String(body.stampBWeather || ""),
        });
        break;

      case "delete_mission":
        await deleteMission(code, String(body.missionId || ""));
        break;

      case "set_question_mood":
        await setDailyQuestionMood(
          code,
          String(body.questionId || ""),
          role,
          String(body.mood || "cozy") as MoodId
        );
        break;

      case "answer_question": {
        const res = await answerDailyQuestion(
          code,
          String(body.questionId || ""),
          role,
          String(body.answerText || ""),
          typeof body.mood === "string" ? (body.mood as MoodId) : null
        );
        meta = res;
        break;
      }

      case "refresh_question":
        await refreshTodayQuestion(code, role);
        break;

      case "add_bucket": {
        const id = await addBucketItem(
          code,
          role,
          String(body.title || ""),
          String(body.category || "places") as BucketCategory,
          String(body.note || ""),
          typeof body.id === "string" ? body.id : undefined
        );
        meta = { id };
        break;
      }

      case "toggle_bucket":
        await toggleBucketItem(code, String(body.id || ""), Boolean(body.done));
        break;

      case "delete_bucket":
        await deleteBucketItem(code, String(body.id || ""));
        break;

      case "toggle_archive_like": {
        const targetType: ArchiveTargetType =
          body.targetType === "mission" ? "mission" : "question";
        await toggleArchiveLike(code, role, targetType, String(body.targetId || ""));
        break;
      }

      case "add_archive_comment": {
        const targetType: ArchiveTargetType =
          body.targetType === "mission" ? "mission" : "question";
        const res = await addArchiveComment(
          code,
          role,
          targetType,
          String(body.targetId || ""),
          String(body.body || "")
        );
        meta = res;
        break;
      }

      case "delete_archive_comment":
        await deleteArchiveComment(code, role, String(body.commentId || ""));
        break;

      default:
        return NextResponse.json({ error: "UNKNOWN_ACTION" }, { status: 400 });
    }

    const snapshot = await getSpaceSnapshot(code, role, pin);
    return NextResponse.json({ snapshot, ...meta }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "SERVER_ERROR";
    const status =
      message.includes("TOO_LARGE") ||
      message.includes("INVALID_") ||
      message.includes("EMPTY_") ||
      message.includes("LOCKED") ||
      message.includes("REFRESH_LIMIT")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
