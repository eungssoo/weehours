import type { AppLang, PartnerRole } from "@/types/weehours";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

export function isPushApiAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getCurrentPushSubscribed(): Promise<boolean> {
  if (!isPushApiAvailable()) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function subscribeSpacePush(params: {
  spaceCode: string;
  role: PartnerRole;
  pin: string;
  lang: AppLang;
}): Promise<{ ok: boolean; reason?: "ios_install" | "denied" | "unsupported" | "failed" }> {
  if (isIosNonStandalone()) return { ok: false, reason: "ios_install" };
  if (!isPushApiAvailable()) return { ok: false, reason: "unsupported" };

  const perm = await Notification.requestPermission();
  if (perm !== "granted") return { ok: false, reason: "denied" };

  try {
    const keyRes = await fetch("/api/push");
    if (!keyRes.ok) return { ok: false, reason: "failed" };
    const keyData = (await keyRes.json()) as { vapidPublicKey?: string; supported?: boolean };
    if (!keyData.vapidPublicKey) return { ok: false, reason: "unsupported" };

    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const appKey = urlBase64ToUint8Array(keyData.vapidPublicKey);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appKey.buffer as ArrayBuffer,
      });
    }

    const json = sub.toJSON();
    const saveRes = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "subscribe",
        code: params.spaceCode,
        role: params.role,
        pin: params.pin,
        lang: params.lang,
        subscription: {
          endpoint: sub.endpoint,
          keys: {
            p256dh: json.keys?.p256dh || "",
            auth: json.keys?.auth || "",
          },
        },
      }),
    });
    return { ok: saveRes.ok, reason: saveRes.ok ? undefined : "failed" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

export async function unsubscribeSpacePush(params: {
  spaceCode: string;
  role: PartnerRole;
  pin: string;
}): Promise<void> {
  if (!isPushApiAvailable()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "unsubscribe",
        code: params.spaceCode,
        role: params.role,
        pin: params.pin,
        endpoint,
      }),
    }).catch(() => {});
  } catch {
    // ignore
  }
}
