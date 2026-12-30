import { NextRequest, NextResponse } from "next/server";
import { getEnvSecret } from "@/lib/cloudflareEnv";
import { sendDueQuestionReminders } from "@/lib/spaceStore";

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(request: NextRequest) {
  const expected = getEnvSecret("CRON_SECRET");
  if (!expected) {
    return NextResponse.json({ error: "CRON_NOT_CONFIGURED" }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || !constantTimeEqual(token, expected)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const result = await sendDueQuestionReminders(new Date());
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("POST /api/cron/daily-reminder error:", err);
    return NextResponse.json({ error: "CRON_FAILED" }, { status: 500 });
  }
}
