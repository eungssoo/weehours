import { NextRequest, NextResponse } from "next/server";
import { normalizeSpaceCode, verifySpaceAccess } from "@/lib/spaceStore";
import {
  getVapidPublicKey,
  removePushSubscription,
  savePushSubscription,
} from "@/lib/webPushServer";
import type { AppLang, PartnerRole } from "@/types/weehours";

export async function GET() {
  const pub = getVapidPublicKey();
  return NextResponse.json(
    { vapidPublicKey: pub, supported: Boolean(pub) },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const code = normalizeSpaceCode(String(body.code || ""));
    const role: PartnerRole = body.role === "b" ? "b" : "a";
    const pin = String(body.pin || "");

    const access = await verifySpaceAccess(code, pin);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    if (action === "subscribe") {
      const sub = body.subscription as
        | { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
        | undefined;
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
        return NextResponse.json({ error: "INVALID_SUBSCRIPTION" }, { status: 400 });
      }
      const lang: AppLang = body.lang === "en" ? "en" : "ko";
      const ok = await savePushSubscription({
        spaceCode: code,
        role,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        lang,
      });
      if (!ok) {
        return NextResponse.json({ error: "PUSH_ENDPOINT_REJECTED" }, { status: 403 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "unsubscribe") {
      const endpoint = String(body.endpoint || "");
      if (endpoint) {
        await removePushSubscription(code, role, endpoint);
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "PUSH_ERROR" }, { status: 500 });
  }
}
