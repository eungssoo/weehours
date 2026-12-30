import { getCloudflareEnv, getEnvSecret } from "@/lib/cloudflareEnv";
import type { AppLang, PartnerRole } from "@/types/weehours";

export interface PushSubscriptionRecord {
  id: string;
  space_code: string;
  role: PartnerRole;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: AppLang;
  updated_at: number;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const ALLOWED_PUSH_SUFFIXES = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
  "push.apple.com",
  "push.services.mozilla.com",
  "android.googleapis.com",
];

const memorySubs = new Map<string, PushSubscriptionRecord>();

export function isAllowedPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

export function getVapidPublicKey(): string {
  return getEnvSecret("VAPID_PUBLIC_KEY");
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const raw = atob(padded + "=".repeat(padLen));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function hashId(spaceCode: string, role: PartnerRole, endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${spaceCode}:${role}:${endpoint}`)
  );
  return `psh_${base64UrlEncode(new Uint8Array(digest).slice(0, 12))}`;
}

export async function savePushSubscription(params: {
  spaceCode: string;
  role: PartnerRole;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: AppLang;
}): Promise<boolean> {
  if (!isAllowedPushEndpoint(params.endpoint)) return false;
  if (!params.p256dh || !params.auth || params.p256dh.length > 256 || params.auth.length > 128) {
    return false;
  }

  const id = await hashId(params.spaceCode, params.role, params.endpoint);
  const now = Date.now();
  const record: PushSubscriptionRecord = {
    id,
    space_code: params.spaceCode,
    role: params.role,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    lang: params.lang === "en" ? "en" : "ko",
    updated_at: now,
  };

  memorySubs.set(id, record);
  const d1 = getCloudflareEnv().WEEHOURS_DB;
  if (d1) {
    try {
      await d1
        .prepare(
          `INSERT INTO push_subscriptions (id, space_code, role, endpoint, p256dh, auth, lang, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(space_code, role, endpoint) DO UPDATE SET
             p256dh = excluded.p256dh,
             auth = excluded.auth,
             lang = excluded.lang,
             updated_at = excluded.updated_at`
        )
        .bind(
          record.id,
          record.space_code,
          record.role,
          record.endpoint,
          record.p256dh,
          record.auth,
          record.lang,
          record.updated_at
        )
        .run();
    } catch {
      // ignore
    }
  }
  return true;
}

export async function removePushSubscription(
  spaceCode: string,
  role: PartnerRole,
  endpoint: string
): Promise<void> {
  const id = await hashId(spaceCode, role, endpoint);
  memorySubs.delete(id);
  const d1 = getCloudflareEnv().WEEHOURS_DB;
  if (d1) {
    try {
      await d1
        .prepare("DELETE FROM push_subscriptions WHERE space_code = ? AND role = ? AND endpoint = ?")
        .bind(spaceCode, role, endpoint)
        .run();
    } catch {
      // ignore
    }
  }
}

async function listPartnerSubscriptions(
  spaceCode: string,
  targetRole: PartnerRole
): Promise<PushSubscriptionRecord[]> {
  const d1 = getCloudflareEnv().WEEHOURS_DB;
  if (d1) {
    try {
      const res = await d1
        .prepare("SELECT * FROM push_subscriptions WHERE space_code = ? AND role = ? LIMIT 8")
        .bind(spaceCode, targetRole)
        .all<PushSubscriptionRecord>();
      return res.results || [];
    } catch {
      // fallback
    }
  }
  return Array.from(memorySubs.values()).filter(
    (s) => s.space_code === spaceCode && s.role === targetRole
  );
}

async function createVapidAuthHeader(
  endpoint: string,
  pubKeyB64Url: string,
  privJwkJson: string
): Promise<string> {
  const url = new URL(endpoint);
  const aud = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const enc = new TextEncoder();
  const headerB64 = base64UrlEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payloadB64 = base64UrlEncode(
    enc.encode(JSON.stringify({ aud, exp, sub: "mailto:hello@weehours-app.pages.dev" }))
  );
  const unsigned = `${headerB64}.${payloadB64}`;

  const jwk = JSON.parse(privJwkJson) as JsonWebKey;
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    enc.encode(unsigned)
  );
  const jwt = `${unsigned}.${base64UrlEncode(new Uint8Array(sigBuf))}`;
  return `vapid t=${jwt}, k=${pubKeyB64Url}`;
}

async function hkdfExtractAndExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const prkKey = await crypto.subtle.importKey(
    "raw",
    salt.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const prk = new Uint8Array(await crypto.subtle.sign("HMAC", prkKey, ikm.buffer as ArrayBuffer));
  const expandKey = await crypto.subtle.importKey(
    "raw",
    prk.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const t1 = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      expandKey,
      concatBytes(info, new Uint8Array([1])).buffer as ArrayBuffer
    )
  );
  return t1.slice(0, length);
}

// RFC 8291 Web Push payload encryption (aes128gcm)
async function encryptWebPushPayload(
  plaintext: Uint8Array,
  clientPubKeyB64Url: string,
  authSecretB64Url: string
): Promise<Uint8Array> {
  const clientPubBytes = base64UrlDecode(clientPubKeyB64Url);
  const authSecret = base64UrlDecode(authSecretB64Url);

  const serverEcdh = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const serverPubBytes = new Uint8Array(await crypto.subtle.exportKey("raw", serverEcdh.publicKey));
  const clientPubKey = await crypto.subtle.importKey(
    "raw",
    clientPubBytes.buffer as ArrayBuffer,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: clientPubKey },
      serverEcdh.privateKey,
      256
    )
  );

  const enc = new TextEncoder();
  const keyInfo = concatBytes(enc.encode("WebPush: info\0"), clientPubBytes, serverPubBytes);
  const ikm = await hkdfExtractAndExpand(authSecret, sharedSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdfExtractAndExpand(
    salt,
    ikm,
    enc.encode("Content-Encoding: aes128gcm\0"),
    16
  );
  const nonce = await hkdfExtractAndExpand(
    salt,
    ikm,
    enc.encode("Content-Encoding: nonce\0"),
    12
  );

  const paddedPlaintext = concatBytes(plaintext, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey(
    "raw",
    cek.buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce.buffer as ArrayBuffer },
      aesKey,
      paddedPlaintext.buffer as ArrayBuffer
    )
  );

  const rsBytes = new Uint8Array(4);
  new DataView(rsBytes.buffer).setUint32(0, 4096, false);
  const header = concatBytes(salt, rsBytes, new Uint8Array([serverPubBytes.length]), serverPubBytes);
  return concatBytes(header, ciphertext);
}

export async function sendPushToPartner(
  spaceCode: string,
  targetRole: PartnerRole,
  buildPayload: (lang: AppLang) => WebPushPayload
): Promise<number> {
  const pubKey = getVapidPublicKey();
  const privJwk = getEnvSecret("VAPID_PRIVATE_KEY");
  if (!pubKey || !privJwk) return 0;

  const subs = await listPartnerSubscriptions(spaceCode, targetRole);
  if (subs.length === 0) return 0;

  let sent = 0;
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        const payload = buildPayload(sub.lang === "en" ? "en" : "ko");
        const authHeader = await createVapidAuthHeader(sub.endpoint, pubKey, privJwk);
        const bodyBytes = await encryptWebPushPayload(
          new TextEncoder().encode(JSON.stringify(payload)),
          sub.p256dh,
          sub.auth
        );
        const res = await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            Authorization: authHeader,
            TTL: "86400",
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            Urgency: "high",
          },
          body: bodyBytes.buffer as ArrayBuffer,
          signal: AbortSignal.timeout(7000),
        });
        if (res.status === 404 || res.status === 410) {
          await removePushSubscription(spaceCode, targetRole, sub.endpoint);
        } else if (res.ok) {
          sent += 1;
        }
      } catch {
        // ignore transient push delivery errors
      }
    })
  );
  return sent;
}
