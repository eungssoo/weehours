import { DEFAULT_CITY_A, DEFAULT_CITY_B, STARTER_BUCKET_ITEMS } from "@/data/presets";
import { SIGNAL_LABELS } from "@/lib/i18n";
import { getCityTimeInfo, sanitizeClock } from "@/lib/skyUtils";
import { sendPushToPartner } from "@/lib/webPushServer";
import type {
  ArchiveCommentEntry,
  ArchiveLikeEntry,
  ArchiveTargetType,
  BucketCategory,
  BucketItemEntry,
  CityConfig,
  DailyQuestionEntry,
  MissionEntry,
  MoodId,
  PartnerRole,
  SignalEntry,
  SignalTag,
  SpaceSnapshot,
  VoiceDropEntry,
} from "@/types/weehours";
import { generateDailyQuestion } from "./aiQuestion";
import { getCloudflareEnv, type D1DatabaseLike } from "./cloudflareEnv";

interface RawSpaceRow {
  code: string;
  pin_hash: string;
  partner_a_name: string;
  partner_b_name: string;
  partner_a_city: string;
  partner_a_lat: number;
  partner_a_lon: number;
  partner_a_tz: string;
  partner_b_city: string;
  partner_b_lat: number;
  partner_b_lon: number;
  partner_b_tz: string;
  partner_a_wake?: string;
  partner_a_sleep?: string;
  partner_b_wake?: string;
  partner_b_sleep?: string;
  partner_a_mood: string;
  partner_a_mood_note: string;
  partner_a_mood_updated_at: number;
  partner_b_mood: string;
  partner_b_mood_note: string;
  partner_b_mood_updated_at: number;
  created_at: number;
  updated_at: number;
}

interface RawSignalRow {
  id: string;
  space_code: string;
  sender_role: PartnerRole;
  local_date: string;
  tag: SignalTag;
  message?: string;
  created_at: number;
}

interface RawVoiceRow {
  id: string;
  space_code: string;
  sender_role: PartnerRole;
  audio_data_url: string;
  duration_ms: number;
  caption: string;
  sender_local_time: string;
  partner_local_time: string;
  created_at: number;
}

interface RawMissionRow {
  id: string;
  space_code: string;
  date_key: string;
  target_role: PartnerRole;
  author_role: PartnerRole;
  prompt_text: string;
  prompt_photo_data_url?: string | null;
  photo_data_url: string | null;
  caption: string;
  stamp_a_time: string;
  stamp_a_weather: string;
  stamp_b_time: string;
  stamp_b_weather: string;
  completed_at: number | null;
  created_at: number;
}

interface RawQuestionRow {
  id: string;
  space_code: string;
  date_key: string;
  category: string;
  question_ko: string;
  question_en: string;
  source: "ai" | "curated";
  mood_a?: string | null;
  mood_b?: string | null;
  refreshed_a?: number | null;
  refreshed_b?: number | null;
  answer_a: string | null;
  answered_a_at: number | null;
  answer_b: string | null;
  answered_b_at: number | null;
  created_at: number;
}

interface RawBucketRow {
  id: string;
  space_code: string;
  title: string;
  category: BucketCategory;
  note: string;
  added_by: PartnerRole;
  done: number;
  done_at: number | null;
  created_at: number;
}

interface RawArchiveLikeRow {
  space_code: string;
  target_type: ArchiveTargetType;
  target_id: string;
  role: PartnerRole;
  created_at: number;
}

interface RawArchiveCommentRow {
  id: string;
  space_code: string;
  target_type: ArchiveTargetType;
  target_id: string;
  author_role: PartnerRole;
  body: string;
  created_at: number;
}

interface LocalDbFile {
  spaces: Record<string, RawSpaceRow>;
  signals: RawSignalRow[];
  voiceDrops: RawVoiceRow[];
  missions: RawMissionRow[];
  questions: RawQuestionRow[];
  bucketItems: RawBucketRow[];
  archiveLikes?: RawArchiveLikeRow[];
  archiveComments?: RawArchiveCommentRow[];
}

const VALID_MOODS = new Set<MoodId>([
  "cozy",
  "sunny",
  "sleepy",
  "missing",
  "hyped",
  "rainy",
  "coffee",
  "focused",
  "hungry",
  "starry",
]);

const VALID_SIGNALS = new Set<SignalTag>(["thinking", "morning", "night", "miss"]);
const VALID_CATEGORIES = new Set<BucketCategory>(["food", "places", "cozy", "adventure"]);

const MAX_MEDIA_BYTES = 260_000;

let memoryDb: LocalDbFile = {
  spaces: {},
  signals: [],
  voiceDrops: [],
  missions: [],
  questions: [],
  bucketItems: [],
  archiveLikes: [],
  archiveComments: [],
};

let schemaInitialized = false;

function getD1(): D1DatabaseLike | null {
  return getCloudflareEnv().WEEHOURS_DB || null;
}

async function ensureD1Schema(db: D1DatabaseLike): Promise<void> {
  if (schemaInitialized) return;
  try {
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS spaces (
        code TEXT PRIMARY KEY,
        pin_hash TEXT NOT NULL DEFAULT '',
        partner_a_name TEXT NOT NULL DEFAULT 'Me',
        partner_b_name TEXT NOT NULL DEFAULT 'Her',
        partner_a_city TEXT NOT NULL DEFAULT 'Kangaroo Point, Brisbane',
        partner_a_lat REAL NOT NULL DEFAULT -27.4793,
        partner_a_lon REAL NOT NULL DEFAULT 153.0357,
        partner_a_tz TEXT NOT NULL DEFAULT 'Australia/Brisbane',
        partner_b_city TEXT NOT NULL DEFAULT 'Motherwell, Scotland',
        partner_b_lat REAL NOT NULL DEFAULT 55.7897,
        partner_b_lon REAL NOT NULL DEFAULT -3.9912,
        partner_b_tz TEXT NOT NULL DEFAULT 'Europe/London',
        partner_a_wake TEXT NOT NULL DEFAULT '07:30',
        partner_a_sleep TEXT NOT NULL DEFAULT '23:30',
        partner_b_wake TEXT NOT NULL DEFAULT '07:30',
        partner_b_sleep TEXT NOT NULL DEFAULT '23:30',
        partner_a_mood TEXT NOT NULL DEFAULT 'cozy',
        partner_a_mood_note TEXT NOT NULL DEFAULT '',
        partner_a_mood_updated_at INTEGER NOT NULL DEFAULT 0,
        partner_b_mood TEXT NOT NULL DEFAULT 'sunny',
        partner_b_mood_note TEXT NOT NULL DEFAULT '',
        partner_b_mood_updated_at INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`),
      db.prepare(`CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        space_code TEXT NOT NULL,
        role TEXT NOT NULL,
        endpoint TEXT NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        lang TEXT NOT NULL DEFAULT 'ko',
        updated_at INTEGER NOT NULL,
        UNIQUE(space_code, role, endpoint)
      )`),
    ]);
    schemaInitialized = true;
  } catch {
    // Migrations already applied
  }
}

async function readLocalDb(): Promise<LocalDbFile> {
  if (typeof process === "undefined" || !process.versions?.node) {
    return memoryDb;
  }
  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const file = path.join(process.cwd(), ".weehours-local-db.json");
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, "utf8");
      memoryDb = JSON.parse(raw) as LocalDbFile;
    }
  } catch {
    // ignore
  }
  return memoryDb;
}

async function writeLocalDb(db: LocalDbFile): Promise<void> {
  memoryDb = db;
  if (typeof process === "undefined" || !process.versions?.node) return;
  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const file = path.join(process.cwd(), ".weehours-local-db.json");
    fs.writeFileSync(file, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export function normalizeSpaceCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

export function generateSpaceCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `WEE${suffix}`;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function hashPin(pin: string): string {
  const trimmed = pin.trim();
  if (!trimmed) return "";
  let h = 2166136261;
  const salted = `weehours_pin::${trimmed}`;
  for (let i = 0; i < salted.length; i += 1) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function todayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function asValidMood(raw?: string | null): MoodId | null {
  if (!raw) return null;
  return VALID_MOODS.has(raw as MoodId) ? (raw as MoodId) : null;
}

function mapQuestionForViewer(row: RawQuestionRow, viewerRole: PartnerRole): DailyQuestionEntry {
  const myAnswer = viewerRole === "a" ? row.answer_a : row.answer_b;
  const myAnsweredAt = viewerRole === "a" ? row.answered_a_at : row.answered_b_at;
  const partnerRaw = viewerRole === "a" ? row.answer_b : row.answer_a;
  const partnerAnsweredAt = viewerRole === "a" ? row.answered_b_at : row.answered_a_at;
  const myMood = asValidMood(viewerRole === "a" ? row.mood_a : row.mood_b);
  const partnerMoodRaw = asValidMood(viewerRole === "a" ? row.mood_b : row.mood_a);
  const unlocked = Boolean(row.answer_a && row.answer_b);
  const editableToday = row.date_key === todayUtcDateKey();
  const myRefreshUsed = Boolean(viewerRole === "a" ? row.refreshed_a : row.refreshed_b);
  const canRefresh = editableToday && !row.answer_a && !row.answer_b && !myRefreshUsed;

  return {
    id: row.id,
    dateKey: row.date_key,
    category: row.category,
    questionKo: row.question_ko,
    questionEn: row.question_en,
    source: row.source === "ai" ? "ai" : "curated",
    myMood,
    partnerMood: unlocked ? partnerMoodRaw : null,
    editableToday,
    myRefreshUsed,
    canRefresh,
    myAnswer: myAnswer ?? null,
    myAnsweredAt: myAnsweredAt ?? null,
    partnerAnswered: Boolean(partnerRaw),
    partnerAnswer: unlocked ? partnerRaw : null,
    partnerAnsweredAt: unlocked ? partnerAnsweredAt ?? null : null,
    unlocked,
    createdAt: row.created_at,
  };
}

export async function createSpace(params: {
  nameA: string;
  nameB: string;
  pin?: string;
  cityA?: CityConfig;
  cityB?: CityConfig;
  wakeA?: string;
  sleepA?: string;
  wakeB?: string;
  sleepB?: string;
}): Promise<{ code: string; snapshot: SpaceSnapshot }> {
  const now = Date.now();
  const code = generateSpaceCode();
  const pinHash = hashPin(params.pin || "");
  const cityA = params.cityA || DEFAULT_CITY_A;
  const cityB = params.cityB || DEFAULT_CITY_B;
  const nameA = (params.nameA || "Me").trim().slice(0, 24) || "Me";
  const nameB = (params.nameB || "Her").trim().slice(0, 24) || "Her";
  const wakeA = sanitizeClock(params.wakeA || "", "07:30");
  const sleepA = sanitizeClock(params.sleepA || "", "23:30");
  const wakeB = sanitizeClock(params.wakeB || "", "07:30");
  const sleepB = sanitizeClock(params.sleepB || "", "23:30");

  const spaceRow: RawSpaceRow = {
    code,
    pin_hash: pinHash,
    partner_a_name: nameA,
    partner_b_name: nameB,
    partner_a_city: cityA.name,
    partner_a_lat: cityA.lat,
    partner_a_lon: cityA.lon,
    partner_a_tz: cityA.tz,
    partner_b_city: cityB.name,
    partner_b_lat: cityB.lat,
    partner_b_lon: cityB.lon,
    partner_b_tz: cityB.tz,
    partner_a_wake: wakeA,
    partner_a_sleep: sleepA,
    partner_b_wake: wakeB,
    partner_b_sleep: sleepB,
    partner_a_mood: "cozy",
    partner_a_mood_note: "",
    partner_a_mood_updated_at: now,
    partner_b_mood: "sunny",
    partner_b_mood_note: "",
    partner_b_mood_updated_at: now,
    created_at: now,
    updated_at: now,
  };

  const d1 = getD1();
  if (d1) {
    await ensureD1Schema(d1);
    await d1
      .prepare(
        `INSERT INTO spaces (
          code, pin_hash, partner_a_name, partner_b_name,
          partner_a_city, partner_a_lat, partner_a_lon, partner_a_tz,
          partner_b_city, partner_b_lat, partner_b_lon, partner_b_tz,
          partner_a_wake, partner_a_sleep, partner_b_wake, partner_b_sleep,
          partner_a_mood, partner_a_mood_note, partner_a_mood_updated_at,
          partner_b_mood, partner_b_mood_note, partner_b_mood_updated_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        spaceRow.code,
        spaceRow.pin_hash,
        spaceRow.partner_a_name,
        spaceRow.partner_b_name,
        spaceRow.partner_a_city,
        spaceRow.partner_a_lat,
        spaceRow.partner_a_lon,
        spaceRow.partner_a_tz,
        spaceRow.partner_b_city,
        spaceRow.partner_b_lat,
        spaceRow.partner_b_lon,
        spaceRow.partner_b_tz,
        wakeA,
        sleepA,
        wakeB,
        sleepB,
        spaceRow.partner_a_mood,
        spaceRow.partner_a_mood_note,
        spaceRow.partner_a_mood_updated_at,
        spaceRow.partner_b_mood,
        spaceRow.partner_b_mood_note,
        spaceRow.partner_b_mood_updated_at,
        spaceRow.created_at,
        spaceRow.updated_at
      )
      .run();

    for (let i = 0; i < STARTER_BUCKET_ITEMS.length; i += 1) {
      const item = STARTER_BUCKET_ITEMS[i];
      await d1
        .prepare(
          `INSERT INTO bucket_items (id, space_code, title, category, note, added_by, done, done_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)`
        )
        .bind(makeId("bkt"), code, item.title, item.category, item.note, i % 2 === 0 ? "a" : "b", now - i * 1000)
        .run();
    }
  } else {
    const local = await readLocalDb();
    local.spaces[code] = spaceRow;
    STARTER_BUCKET_ITEMS.forEach((item, i) => {
      local.bucketItems.push({
        id: makeId("bkt"),
        space_code: code,
        title: item.title,
        category: item.category,
        note: item.note,
        added_by: i % 2 === 0 ? "a" : "b",
        done: 0,
        done_at: null,
        created_at: now - i * 1000,
      });
    });
    await writeLocalDb(local);
  }

  const snapshot = await getSpaceSnapshot(code, "a", params.pin || "");
  if (!snapshot) {
    throw new Error("Failed to initialize space");
  }
  return { code, snapshot };
}

async function getRawSpace(code: string): Promise<RawSpaceRow | null> {
  const d1 = getD1();
  if (d1) {
    await ensureD1Schema(d1);
    return d1.prepare("SELECT * FROM spaces WHERE code = ?").bind(code).first<RawSpaceRow>();
  }
  const local = await readLocalDb();
  return local.spaces[code] || null;
}

export async function verifySpaceAccess(
  code: string,
  pin?: string
): Promise<{ ok: true; space: RawSpaceRow } | { ok: false; status: number; error: string }> {
  const normalized = normalizeSpaceCode(code);
  if (!normalized) return { ok: false, status: 400, error: "INVALID_CODE" };
  const space = await getRawSpace(normalized);
  if (!space) return { ok: false, status: 404, error: "SPACE_NOT_FOUND" };
  if (space.pin_hash && space.pin_hash !== hashPin(pin || "")) {
    return { ok: false, status: 403, error: "PIN_REQUIRED" };
  }
  return { ok: true, space };
}

async function ensureTodayQuestion(
  space: RawSpaceRow,
  forceRefresh = false,
  refreshRole?: PartnerRole
): Promise<void> {
  const dateKey = todayUtcDateKey();
  const d1 = getD1();

  if (d1) {
    const existing = await d1
      .prepare("SELECT * FROM daily_questions WHERE space_code = ? AND date_key = ?")
      .bind(space.code, dateKey)
      .first<RawQuestionRow>();

    if (existing && !forceRefresh) return;
    if (existing && forceRefresh) {
      if (existing.answer_a || existing.answer_b) {
        throw new Error("QUESTION_LOCKED_ANSWERED");
      }
      if (refreshRole === "a" && existing.refreshed_a) {
        throw new Error("REFRESH_LIMIT_REACHED");
      }
      if (refreshRole === "b" && existing.refreshed_b) {
        throw new Error("REFRESH_LIMIT_REACHED");
      }
    }

    const historyRes = await d1
      .prepare("SELECT question_en, question_ko FROM daily_questions WHERE space_code = ? ORDER BY created_at DESC LIMIT 80")
      .bind(space.code)
      .all<{ question_en: string; question_ko: string }>();

    const prev = (historyRes.results || []).flatMap((r) => [r.question_en, r.question_ko]);
    const generated = await generateDailyQuestion({
      cityA: space.partner_a_city,
      cityB: space.partner_b_city,
      previousQuestions: prev,
      dateKey,
      salt: forceRefresh ? String(Date.now()) : "",
    });

    const now = Date.now();
    if (existing && forceRefresh) {
      const refCol = refreshRole === "b" ? "refreshed_b" : "refreshed_a";
      await d1
        .prepare(
          `UPDATE daily_questions
           SET category = ?, question_ko = ?, question_en = ?, source = ?, ${refCol} = 1, created_at = ?
           WHERE id = ?`
        )
        .bind(generated.category, generated.questionKo, generated.questionEn, generated.source, now, existing.id)
        .run();
      await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, space.code).run();
    } else {
      await d1
        .prepare(
          `INSERT OR IGNORE INTO daily_questions
           (id, space_code, date_key, category, question_ko, question_en, source, mood_a, mood_b, refreshed_a, refreshed_b, answer_a, answered_a_at, answer_b, answered_b_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, 0, 0, NULL, NULL, NULL, NULL, ?)`
        )
        .bind(
          makeId("q"),
          space.code,
          dateKey,
          generated.category,
          generated.questionKo,
          generated.questionEn,
          generated.source,
          now
        )
        .run();
    }
    return;
  }

  const local = await readLocalDb();
  const existingIdx = local.questions.findIndex(
    (q) => q.space_code === space.code && q.date_key === dateKey
  );
  const existing = existingIdx >= 0 ? local.questions[existingIdx] : null;
  if (existing && !forceRefresh) return;
  if (existing && forceRefresh) {
    if (existing.answer_a || existing.answer_b) {
      throw new Error("QUESTION_LOCKED_ANSWERED");
    }
    if (refreshRole === "a" && existing.refreshed_a) {
      throw new Error("REFRESH_LIMIT_REACHED");
    }
    if (refreshRole === "b" && existing.refreshed_b) {
      throw new Error("REFRESH_LIMIT_REACHED");
    }
  }

  const prev = local.questions
    .filter((q) => q.space_code === space.code)
    .flatMap((q) => [q.question_en, q.question_ko]);

  const generated = await generateDailyQuestion({
    cityA: space.partner_a_city,
    cityB: space.partner_b_city,
    previousQuestions: prev,
    dateKey,
    salt: forceRefresh ? String(Date.now()) : "",
  });

  const now = Date.now();
  if (existing && forceRefresh) {
    local.questions[existingIdx] = {
      ...existing,
      category: generated.category,
      question_ko: generated.questionKo,
      question_en: generated.questionEn,
      source: generated.source,
      refreshed_a: refreshRole === "a" ? 1 : existing.refreshed_a || 0,
      refreshed_b: refreshRole === "b" ? 1 : existing.refreshed_b || 0,
      created_at: now,
    };
    if (local.spaces[space.code]) local.spaces[space.code].updated_at = now;
  } else {
    local.questions.push({
      id: makeId("q"),
      space_code: space.code,
      date_key: dateKey,
      category: generated.category,
      question_ko: generated.questionKo,
      question_en: generated.questionEn,
      source: generated.source,
      mood_a: null,
      mood_b: null,
      refreshed_a: 0,
      refreshed_b: 0,
      answer_a: null,
      answered_a_at: null,
      answer_b: null,
      answered_b_at: null,
      created_at: now,
    });
  }
  await writeLocalDb(local);
}

export async function getSpaceSnapshot(
  code: string,
  viewerRole: PartnerRole,
  pin?: string
): Promise<SpaceSnapshot | null> {
  const access = await verifySpaceAccess(code, pin);
  if (!access.ok) return null;
  const space = access.space;

  await ensureTodayQuestion(space, false);

  const d1 = getD1();
  let signals: RawSignalRow[] = [];
  let voiceDrops: RawVoiceRow[] = [];
  let missions: RawMissionRow[] = [];
  let questions: RawQuestionRow[] = [];
  let bucketItems: RawBucketRow[] = [];
  let archiveLikes: RawArchiveLikeRow[] = [];
  let archiveComments: RawArchiveCommentRow[] = [];

  if (d1) {
    const [sigRes, voiceRes, missionRes, qRes, bktRes, likesRes, commentsRes] = await Promise.all([
      d1
        .prepare("SELECT * FROM signals WHERE space_code = ? ORDER BY created_at DESC LIMIT 30")
        .bind(space.code)
        .all<RawSignalRow>(),
      d1
        .prepare("SELECT * FROM voice_drops WHERE space_code = ? ORDER BY created_at DESC LIMIT 60")
        .bind(space.code)
        .all<RawVoiceRow>(),
      d1
        .prepare("SELECT * FROM missions WHERE space_code = ? ORDER BY created_at DESC LIMIT 90")
        .bind(space.code)
        .all<RawMissionRow>(),
      d1
        .prepare("SELECT * FROM daily_questions WHERE space_code = ? ORDER BY date_key DESC LIMIT 90")
        .bind(space.code)
        .all<RawQuestionRow>(),
      d1
        .prepare("SELECT * FROM bucket_items WHERE space_code = ? ORDER BY done ASC, created_at DESC LIMIT 150")
        .bind(space.code)
        .all<RawBucketRow>(),
      d1
        .prepare("SELECT * FROM archive_likes WHERE space_code = ? LIMIT 400")
        .bind(space.code)
        .all<RawArchiveLikeRow>()
        .catch(() => ({ results: [] as RawArchiveLikeRow[] })),
      d1
        .prepare("SELECT * FROM archive_comments WHERE space_code = ? ORDER BY created_at ASC LIMIT 250")
        .bind(space.code)
        .all<RawArchiveCommentRow>()
        .catch(() => ({ results: [] as RawArchiveCommentRow[] })),
    ]);
    signals = sigRes.results || [];
    voiceDrops = voiceRes.results || [];
    missions = missionRes.results || [];
    questions = qRes.results || [];
    bucketItems = bktRes.results || [];
    archiveLikes = likesRes.results || [];
    archiveComments = commentsRes.results || [];
  } else {
    const local = await readLocalDb();
    signals = local.signals
      .filter((s) => s.space_code === space.code)
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 30);
    voiceDrops = local.voiceDrops
      .filter((v) => v.space_code === space.code)
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 60);
    missions = local.missions
      .filter((m) => m.space_code === space.code)
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 90);
    questions = local.questions
      .filter((q) => q.space_code === space.code)
      .sort((a, b) => b.date_key.localeCompare(a.date_key))
      .slice(0, 90);
    bucketItems = local.bucketItems
      .filter((b) => b.space_code === space.code)
      .sort((a, b) => a.done - b.done || b.created_at - a.created_at)
      .slice(0, 150);
    archiveLikes = (local.archiveLikes || []).filter((l) => l.space_code === space.code).slice(0, 400);
    archiveComments = (local.archiveComments || [])
      .filter((c) => c.space_code === space.code)
      .sort((a, b) => a.created_at - b.created_at)
      .slice(0, 250);
  }

  const todayKey = todayUtcDateKey();
  const mappedQuestions = questions.map((q) => mapQuestionForViewer(q, viewerRole));
  const todayQuestion = mappedQuestions.find((q) => q.dateKey === todayKey) || mappedQuestions[0] || null;
  const pastQuestions = mappedQuestions.filter((q) => q.id !== todayQuestion?.id);

  return {
    code: space.code,
    hasPin: Boolean(space.pin_hash),
    partnerA: {
      role: "a",
      name: space.partner_a_name,
      city: {
        name: space.partner_a_city,
        lat: space.partner_a_lat,
        lon: space.partner_a_lon,
        tz: space.partner_a_tz,
      },
      wakeTime: sanitizeClock(space.partner_a_wake || "", "07:30"),
      sleepTime: sanitizeClock(space.partner_a_sleep || "", "23:30"),
      mood: VALID_MOODS.has(space.partner_a_mood as MoodId)
        ? (space.partner_a_mood as MoodId)
        : "cozy",
      moodNote: space.partner_a_mood_note || "",
      moodUpdatedAt: space.partner_a_mood_updated_at || space.created_at,
    },
    partnerB: {
      role: "b",
      name: space.partner_b_name,
      city: {
        name: space.partner_b_city,
        lat: space.partner_b_lat,
        lon: space.partner_b_lon,
        tz: space.partner_b_tz,
      },
      wakeTime: sanitizeClock(space.partner_b_wake || "", "07:30"),
      sleepTime: sanitizeClock(space.partner_b_sleep || "", "23:30"),
      mood: VALID_MOODS.has(space.partner_b_mood as MoodId)
        ? (space.partner_b_mood as MoodId)
        : "sunny",
      moodNote: space.partner_b_mood_note || "",
      moodUpdatedAt: space.partner_b_mood_updated_at || space.created_at,
    },
    signals: signals.map(
      (s): SignalEntry => ({
        id: s.id,
        senderRole: s.sender_role,
        localDate: s.local_date,
        tag: s.tag,
        message: s.message || "",
        createdAt: s.created_at,
      })
    ),
    voiceDrops: voiceDrops.map(
      (v): VoiceDropEntry => ({
        id: v.id,
        senderRole: v.sender_role,
        audioDataUrl: v.audio_data_url,
        durationMs: v.duration_ms,
        caption: v.caption,
        senderLocalTime: v.sender_local_time,
        partnerLocalTime: v.partner_local_time,
        createdAt: v.created_at,
      })
    ),
    missions: missions.map(
      (m): MissionEntry => ({
        id: m.id,
        dateKey: m.date_key,
        targetRole: m.target_role,
        authorRole: m.author_role,
        promptText: m.prompt_text,
        promptPhotoDataUrl: m.prompt_photo_data_url ?? null,
        photoDataUrl: m.photo_data_url,
        caption: m.caption,
        stampATime: m.stamp_a_time,
        stampAWeather: m.stamp_a_weather,
        stampBTime: m.stamp_b_time,
        stampBWeather: m.stamp_b_weather,
        completedAt: m.completed_at,
        createdAt: m.created_at,
      })
    ),
    todayQuestion,
    pastQuestions,
    bucketItems: bucketItems.map(
      (b): BucketItemEntry => ({
        id: b.id,
        title: b.title,
        category: VALID_CATEGORIES.has(b.category) ? b.category : "places",
        note: b.note,
        addedBy: b.added_by,
        done: Boolean(b.done),
        doneAt: b.done_at,
        createdAt: b.created_at,
      })
    ),
    archiveLikes: archiveLikes.map(
      (l): ArchiveLikeEntry => ({
        targetType: l.target_type === "mission" ? "mission" : "question",
        targetId: l.target_id,
        role: l.role === "b" ? "b" : "a",
      })
    ),
    archiveComments: archiveComments.map(
      (c): ArchiveCommentEntry => ({
        id: c.id,
        targetType: c.target_type === "mission" ? "mission" : "question",
        targetId: c.target_id,
        authorRole: c.author_role === "b" ? "b" : "a",
        body: c.body,
        createdAt: c.created_at,
      })
    ),
    updatedAt: space.updated_at,
  };
}

export async function updateSpaceProfiles(
  code: string,
  updates: {
    nameA?: string;
    nameB?: string;
    cityA?: CityConfig;
    cityB?: CityConfig;
    wakeA?: string;
    sleepA?: string;
    wakeB?: string;
    sleepB?: string;
  }
): Promise<void> {
  const now = Date.now();
  const space = await getRawSpace(code);
  if (!space) throw new Error("SPACE_NOT_FOUND");

  const nextAName = updates.nameA?.trim().slice(0, 24) || space.partner_a_name;
  const nextBName = updates.nameB?.trim().slice(0, 24) || space.partner_b_name;
  const nextACity = updates.cityA || {
    name: space.partner_a_city,
    lat: space.partner_a_lat,
    lon: space.partner_a_lon,
    tz: space.partner_a_tz,
  };
  const nextBCity = updates.cityB || {
    name: space.partner_b_city,
    lat: space.partner_b_lat,
    lon: space.partner_b_lon,
    tz: space.partner_b_tz,
  };
  const nextWakeA = sanitizeClock(updates.wakeA || "", space.partner_a_wake || "07:30");
  const nextSleepA = sanitizeClock(updates.sleepA || "", space.partner_a_sleep || "23:30");
  const nextWakeB = sanitizeClock(updates.wakeB || "", space.partner_b_wake || "07:30");
  const nextSleepB = sanitizeClock(updates.sleepB || "", space.partner_b_sleep || "23:30");

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `UPDATE spaces SET
          partner_a_name = ?, partner_b_name = ?,
          partner_a_city = ?, partner_a_lat = ?, partner_a_lon = ?, partner_a_tz = ?,
          partner_b_city = ?, partner_b_lat = ?, partner_b_lon = ?, partner_b_tz = ?,
          partner_a_wake = ?, partner_a_sleep = ?, partner_b_wake = ?, partner_b_sleep = ?,
          updated_at = ?
         WHERE code = ?`
      )
      .bind(
        nextAName,
        nextBName,
        nextACity.name,
        nextACity.lat,
        nextACity.lon,
        nextACity.tz,
        nextBCity.name,
        nextBCity.lat,
        nextBCity.lon,
        nextBCity.tz,
        nextWakeA,
        nextSleepA,
        nextWakeB,
        nextSleepB,
        now,
        code
      )
      .run();
    return;
  }

  const local = await readLocalDb();
  local.spaces[code] = {
    ...space,
    partner_a_name: nextAName,
    partner_b_name: nextBName,
    partner_a_city: nextACity.name,
    partner_a_lat: nextACity.lat,
    partner_a_lon: nextACity.lon,
    partner_a_tz: nextACity.tz,
    partner_b_city: nextBCity.name,
    partner_b_lat: nextBCity.lat,
    partner_b_lon: nextBCity.lon,
    partner_b_tz: nextBCity.tz,
    partner_a_wake: nextWakeA,
    partner_a_sleep: nextSleepA,
    partner_b_wake: nextWakeB,
    partner_b_sleep: nextSleepB,
    updated_at: now,
  };
  await writeLocalDb(local);
}

export async function sendDailySignal(
  code: string,
  role: PartnerRole,
  localDate: string,
  tag: SignalTag,
  customMessage = ""
): Promise<{ sent: boolean; alreadySent: boolean; pushSent: number }> {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(localDate) ? localDate : todayUtcDateKey();
  const safeTag: SignalTag = VALID_SIGNALS.has(tag) ? tag : "thinking";
  const cleanMessage = (customMessage || "").trim().slice(0, 80);
  const now = Date.now();
  const space = await getRawSpace(code);
  const senderName =
    role === "a" ? space?.partner_a_name || "Partner" : space?.partner_b_name || "Partner";
  const targetRole: PartnerRole = role === "a" ? "b" : "a";

  const d1 = getD1();
  if (d1) {
    const existing = await d1
      .prepare("SELECT id FROM signals WHERE space_code = ? AND sender_role = ? AND local_date = ?")
      .bind(code, role, safeDate)
      .first<{ id: string }>();
    if (existing) {
      return { sent: false, alreadySent: true, pushSent: 0 };
    }
    await d1
      .prepare(
        "INSERT INTO signals (id, space_code, sender_role, local_date, tag, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(makeId("sig"), code, role, safeDate, safeTag, cleanMessage, now)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
  } else {
    const local = await readLocalDb();
    const dup = local.signals.find(
      (s) => s.space_code === code && s.sender_role === role && s.local_date === safeDate
    );
    if (dup) return { sent: false, alreadySent: true, pushSent: 0 };
    local.signals.push({
      id: makeId("sig"),
      space_code: code,
      sender_role: role,
      local_date: safeDate,
      tag: safeTag,
      message: cleanMessage,
      created_at: now,
    });
    if (local.spaces[code]) local.spaces[code].updated_at = now;
    await writeLocalDb(local);
  }

  // Send real Web Push notification to partner's subscribed device(s)
  const pushSent = await sendPushToPartner(code, targetRole, (partnerLang) => ({
    title: `WeeHours · ${senderName}`,
    body: cleanMessage || SIGNAL_LABELS[safeTag][partnerLang],
    url: `/?space=${encodeURIComponent(code)}&tab=sky`,
    tag: `weehours-signal-${safeDate}`,
  }));

  return { sent: true, alreadySent: false, pushSent };
}

export async function addVoiceDrop(
  code: string,
  role: PartnerRole,
  payload: {
    audioDataUrl: string;
    durationMs: number;
    caption: string;
    senderLocalTime: string;
    partnerLocalTime: string;
  }
): Promise<void> {
  if (!payload.audioDataUrl.startsWith("data:audio/")) {
    throw new Error("INVALID_AUDIO");
  }
  if (payload.audioDataUrl.length > MAX_MEDIA_BYTES) {
    throw new Error("AUDIO_TOO_LARGE");
  }
  const now = Date.now();
  const row: RawVoiceRow = {
    id: makeId("vox"),
    space_code: code,
    sender_role: role,
    audio_data_url: payload.audioDataUrl,
    duration_ms: Math.min(11_000, Math.max(500, Math.round(payload.durationMs || 0))),
    caption: (payload.caption || "").trim().slice(0, 80),
    sender_local_time: (payload.senderLocalTime || "").slice(0, 40),
    partner_local_time: (payload.partnerLocalTime || "").slice(0, 40),
    created_at: now,
  };

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO voice_drops (id, space_code, sender_role, audio_data_url, duration_ms, caption, sender_local_time, partner_local_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.space_code,
        row.sender_role,
        row.audio_data_url,
        row.duration_ms,
        row.caption,
        row.sender_local_time,
        row.partner_local_time,
        row.created_at
      )
      .run();
    await d1
      .prepare(
        `DELETE FROM voice_drops WHERE space_code = ? AND id NOT IN (
          SELECT id FROM voice_drops WHERE space_code = ? ORDER BY created_at DESC LIMIT 60
        )`
      )
      .bind(code, code)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }

  const local = await readLocalDb();
  local.voiceDrops.push(row);
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function deleteVoiceDrop(code: string, id: string): Promise<void> {
  const now = Date.now();
  const d1 = getD1();
  if (d1) {
    await d1.prepare("DELETE FROM voice_drops WHERE id = ? AND space_code = ?").bind(id, code).run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }
  const local = await readLocalDb();
  local.voiceDrops = local.voiceDrops.filter((v) => !(v.id === id && v.space_code === code));
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function assignMorningMission(
  code: string,
  authorRole: PartnerRole,
  promptText: string,
  dateKey: string,
  promptPhotoDataUrl?: string | null
): Promise<void> {
  const cleanPrompt = promptText.trim().slice(0, 140);
  if (!cleanPrompt) throw new Error("EMPTY_MISSION");
  let safePromptPhoto: string | null = null;
  if (promptPhotoDataUrl) {
    if (!promptPhotoDataUrl.startsWith("data:image/")) throw new Error("INVALID_IMAGE");
    if (promptPhotoDataUrl.length > MAX_MEDIA_BYTES) throw new Error("IMAGE_TOO_LARGE");
    safePromptPhoto = promptPhotoDataUrl;
  }

  const targetRole: PartnerRole = authorRole === "a" ? "b" : "a";
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : todayUtcDateKey();
  const now = Date.now();

  const row: RawMissionRow = {
    id: makeId("msn"),
    space_code: code,
    date_key: safeDate,
    target_role: targetRole,
    author_role: authorRole,
    prompt_text: cleanPrompt,
    prompt_photo_data_url: safePromptPhoto,
    photo_data_url: null,
    caption: "",
    stamp_a_time: "",
    stamp_a_weather: "",
    stamp_b_time: "",
    stamp_b_weather: "",
    completed_at: null,
    created_at: now,
  };

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO missions (
          id, space_code, date_key, target_role, author_role, prompt_text, prompt_photo_data_url,
          photo_data_url, caption, stamp_a_time, stamp_a_weather, stamp_b_time, stamp_b_weather,
          completed_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', '', '', '', '', NULL, ?)`
      )
      .bind(
        row.id,
        row.space_code,
        row.date_key,
        row.target_role,
        row.author_role,
        row.prompt_text,
        safePromptPhoto,
        row.created_at
      )
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }

  const local = await readLocalDb();
  local.missions.push(row);
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function completeMorningMission(
  code: string,
  missionId: string,
  payload: {
    photoDataUrl: string;
    caption: string;
    stampATime: string;
    stampAWeather: string;
    stampBTime: string;
    stampBWeather: string;
  }
): Promise<void> {
  if (!payload.photoDataUrl.startsWith("data:image/")) {
    throw new Error("INVALID_IMAGE");
  }
  if (payload.photoDataUrl.length > MAX_MEDIA_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }
  const now = Date.now();
  const safeCaption = (payload.caption || "").trim().slice(0, 120);

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `UPDATE missions SET
          photo_data_url = ?, caption = ?,
          stamp_a_time = ?, stamp_a_weather = ?,
          stamp_b_time = ?, stamp_b_weather = ?,
          completed_at = ?
         WHERE id = ? AND space_code = ?`
      )
      .bind(
        payload.photoDataUrl,
        safeCaption,
        (payload.stampATime || "").slice(0, 40),
        (payload.stampAWeather || "").slice(0, 40),
        (payload.stampBTime || "").slice(0, 40),
        (payload.stampBWeather || "").slice(0, 40),
        now,
        missionId,
        code
      )
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }

  const local = await readLocalDb();
  const target = local.missions.find((m) => m.id === missionId && m.space_code === code);
  if (target) {
    target.photo_data_url = payload.photoDataUrl;
    target.caption = safeCaption;
    target.stamp_a_time = (payload.stampATime || "").slice(0, 40);
    target.stamp_a_weather = (payload.stampAWeather || "").slice(0, 40);
    target.stamp_b_time = (payload.stampBTime || "").slice(0, 40);
    target.stamp_b_weather = (payload.stampBWeather || "").slice(0, 40);
    target.completed_at = now;
  }
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function deleteMission(code: string, missionId: string): Promise<void> {
  const now = Date.now();
  const d1 = getD1();
  if (d1) {
    await d1.prepare("DELETE FROM missions WHERE id = ? AND space_code = ?").bind(missionId, code).run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }
  const local = await readLocalDb();
  local.missions = local.missions.filter((m) => !(m.id === missionId && m.space_code === code));
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function setDailyQuestionMood(
  code: string,
  questionId: string,
  role: PartnerRole,
  mood: MoodId
): Promise<void> {
  if (!VALID_MOODS.has(mood)) throw new Error("INVALID_MOOD");
  const todayKey = todayUtcDateKey();
  const now = Date.now();
  const d1 = getD1();

  if (d1) {
    const q = await d1
      .prepare("SELECT date_key FROM daily_questions WHERE id = ? AND space_code = ?")
      .bind(questionId, code)
      .first<{ date_key: string }>();
    if (!q) throw new Error("QUESTION_NOT_FOUND");
    if (q.date_key !== todayKey) throw new Error("MOOD_LOCKED_PAST_DAY");

    const col = role === "a" ? "mood_a" : "mood_b";
    await d1
      .prepare(`UPDATE daily_questions SET ${col} = ? WHERE id = ? AND space_code = ?`)
      .bind(mood, questionId, code)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }

  const local = await readLocalDb();
  const q = local.questions.find((item) => item.id === questionId && item.space_code === code);
  if (!q) throw new Error("QUESTION_NOT_FOUND");
  if (q.date_key !== todayKey) throw new Error("MOOD_LOCKED_PAST_DAY");
  if (role === "a") q.mood_a = mood;
  else q.mood_b = mood;
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function answerDailyQuestion(
  code: string,
  questionId: string,
  role: PartnerRole,
  answerText: string,
  mood?: MoodId | null
): Promise<{ pushSent: number }> {
  const clean = answerText.trim().slice(0, 500);
  if (!clean) throw new Error("EMPTY_ANSWER");
  const safeMood = mood && VALID_MOODS.has(mood) ? mood : null;
  const now = Date.now();
  const d1 = getD1();

  const space = await getRawSpace(code);
  const senderName =
    role === "a" ? space?.partner_a_name || "Partner" : space?.partner_b_name || "Partner";
  const targetRole: PartnerRole = role === "a" ? "b" : "a";

  let wasAlreadyAnswered = false;
  let partnerAlreadyAnswered = false;
  let questionDateKey = todayUtcDateKey();

  if (d1) {
    const existing = await d1
      .prepare("SELECT date_key, answer_a, answer_b FROM daily_questions WHERE id = ? AND space_code = ?")
      .bind(questionId, code)
      .first<{ date_key: string; answer_a: string | null; answer_b: string | null }>();
    if (existing) {
      questionDateKey = existing.date_key;
      wasAlreadyAnswered = role === "a" ? Boolean(existing.answer_a) : Boolean(existing.answer_b);
      partnerAlreadyAnswered = role === "a" ? Boolean(existing.answer_b) : Boolean(existing.answer_a);
    }

    const colAns = role === "a" ? "answer_a" : "answer_b";
    const colTs = role === "a" ? "answered_a_at" : "answered_b_at";
    const colMood = role === "a" ? "mood_a" : "mood_b";
    if (safeMood) {
      await d1
        .prepare(
          `UPDATE daily_questions SET ${colAns} = ?, ${colTs} = ?, ${colMood} = ? WHERE id = ? AND space_code = ?`
        )
        .bind(clean, now, safeMood, questionId, code)
        .run();
    } else {
      await d1
        .prepare(`UPDATE daily_questions SET ${colAns} = ?, ${colTs} = ? WHERE id = ? AND space_code = ?`)
        .bind(clean, now, questionId, code)
        .run();
    }
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
  } else {
    const local = await readLocalDb();
    const q = local.questions.find((item) => item.id === questionId && item.space_code === code);
    if (q) {
      questionDateKey = q.date_key;
      wasAlreadyAnswered = role === "a" ? Boolean(q.answer_a) : Boolean(q.answer_b);
      partnerAlreadyAnswered = role === "a" ? Boolean(q.answer_b) : Boolean(q.answer_a);
      if (role === "a") {
        q.answer_a = clean;
        q.answered_a_at = now;
        if (safeMood) q.mood_a = safeMood;
      } else {
        q.answer_b = clean;
        q.answered_b_at = now;
        if (safeMood) q.mood_b = safeMood;
      }
    }
    if (local.spaces[code]) local.spaces[code].updated_at = now;
    await writeLocalDb(local);
  }

  let pushSent = 0;
  if (!wasAlreadyAnswered) {
    pushSent = await sendPushToPartner(code, targetRole, (partnerLang) => ({
      title: `WeeHours · ${senderName}`,
      body: partnerAlreadyAnswered
        ? partnerLang === "ko"
          ? "오늘의 1질문 답변이 공개됐어요. 지금 확인해 보세요."
          : "Today's question answers are now unlocked!"
        : partnerLang === "ko"
          ? "오늘의 1질문에 답변을 남겼어요. 나도 답하면 바로 공개돼요."
          : "Answered today's question. Reply to unlock both!",
      url: `/?space=${encodeURIComponent(code)}&tab=today`,
      tag: `weehours-question-${questionDateKey}`,
    }));
  }

  return { pushSent };
}

export async function sendDueQuestionReminders(now = new Date()): Promise<{
  checked: number;
  due: number;
  sent: number;
  skippedAnswered: number;
  skippedAlreadyReminded: number;
}> {
  const d1 = getD1();
  if (!d1) {
    return { checked: 0, due: 0, sent: 0, skippedAnswered: 0, skippedAlreadyReminded: 0 };
  }

  const nowMs = now.getTime();
  const utcDateKey = now.toISOString().slice(0, 10);

  const targetsRes = await d1
    .prepare(
      `SELECT DISTINCT p.space_code, p.role, s.partner_a_tz, s.partner_b_tz
       FROM push_subscriptions p
       INNER JOIN spaces s ON s.code = p.space_code`
    )
    .all<{
      space_code: string;
      role: PartnerRole;
      partner_a_tz: string;
      partner_b_tz: string;
    }>();

  const targets = targetsRes.results || [];
  let due = 0;
  let sent = 0;
  let skippedAnswered = 0;
  let skippedAlreadyReminded = 0;

  for (const target of targets) {
    const tz = target.role === "a" ? target.partner_a_tz : target.partner_b_tz;
    const localInfo = getCityTimeInfo(now, tz || "UTC", "en");
    const localHour = Math.floor(localInfo.hourFloat);
    if (localHour !== 23) continue;

    due += 1;

    const already = await d1
      .prepare(
        "SELECT sent_at FROM question_reminders WHERE space_code = ? AND role = ? AND local_date = ?"
      )
      .bind(target.space_code, target.role, localInfo.dateKey)
      .first<{ sent_at: number }>();
    if (already) {
      skippedAlreadyReminded += 1;
      continue;
    }

    const qRow = await d1
      .prepare("SELECT answer_a, answer_b FROM daily_questions WHERE space_code = ? AND date_key = ?")
      .bind(target.space_code, utcDateKey)
      .first<{ answer_a: string | null; answer_b: string | null }>();
    const hasAnswered =
      qRow && (target.role === "a" ? Boolean(qRow.answer_a) : Boolean(qRow.answer_b));
    if (hasAnswered) {
      skippedAnswered += 1;
      continue;
    }

    const delivered = await sendPushToPartner(target.space_code, target.role, (partnerLang) => ({
      title: partnerLang === "ko" ? "WeeHours · 오늘의 1질문" : "WeeHours · Today's Question",
      body:
        partnerLang === "ko"
          ? "오후 11시예요. 잠들기 전에 오늘의 1질문에 답해 보세요."
          : "It's 11 PM. Answer today's question before bed.",
      url: `/?space=${encodeURIComponent(target.space_code)}&tab=today`,
      tag: `weehours-q-remind-${localInfo.dateKey}`,
    }));

    if (delivered > 0) sent += delivered;

    await d1
      .prepare(
        "INSERT OR IGNORE INTO question_reminders (space_code, role, local_date, sent_at) VALUES (?, ?, ?, ?)"
      )
      .bind(target.space_code, target.role, localInfo.dateKey, nowMs)
      .run();
  }

  // Keep question_reminders table tiny (prune entries older than 7 days)
  try {
    await d1
      .prepare("DELETE FROM question_reminders WHERE sent_at < ?")
      .bind(nowMs - 7 * 24 * 3600 * 1000)
      .run();
  } catch {
    // non-fatal cleanup
  }

  return {
    checked: targets.length,
    due,
    sent,
    skippedAnswered,
    skippedAlreadyReminded,
  };
}

export async function refreshTodayQuestion(code: string, role: PartnerRole): Promise<void> {
  const space = await getRawSpace(code);
  if (!space) throw new Error("SPACE_NOT_FOUND");
  await ensureTodayQuestion(space, true, role);
}

export async function addBucketItem(
  code: string,
  role: PartnerRole,
  title: string,
  category: BucketCategory,
  note: string,
  customId?: string
): Promise<string> {
  const cleanTitle = title.trim().slice(0, 120);
  if (!cleanTitle) throw new Error("EMPTY_BUCKET");
  const safeCat: BucketCategory = VALID_CATEGORIES.has(category) ? category : "places";
  const safeNote = (note || "").trim().slice(0, 160);
  const now = Date.now();
  const id = customId || makeId("bkt");

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO bucket_items (id, space_code, title, category, note, added_by, done, done_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)`
      )
      .bind(id, code, cleanTitle, safeCat, safeNote, role, now)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return id;
  }

  const local = await readLocalDb();
  local.bucketItems.push({
    id,
    space_code: code,
    title: cleanTitle,
    category: safeCat,
    note: safeNote,
    added_by: role,
    done: 0,
    done_at: null,
    created_at: now,
  });
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
  return id;
}

export async function toggleBucketItem(code: string, id: string, done: boolean): Promise<void> {
  const now = Date.now();
  const d1 = getD1();
  if (d1) {
    await d1
      .prepare("UPDATE bucket_items SET done = ?, done_at = ? WHERE id = ? AND space_code = ?")
      .bind(done ? 1 : 0, done ? now : null, id, code)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }
  const local = await readLocalDb();
  const item = local.bucketItems.find((b) => b.id === id && b.space_code === code);
  if (item) {
    item.done = done ? 1 : 0;
    item.done_at = done ? now : null;
  }
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function deleteBucketItem(code: string, id: string): Promise<void> {
  const now = Date.now();
  const d1 = getD1();
  if (d1) {
    await d1.prepare("DELETE FROM bucket_items WHERE id = ? AND space_code = ?").bind(id, code).run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }
  const local = await readLocalDb();
  local.bucketItems = local.bucketItems.filter((b) => !(b.id === id && b.space_code === code));
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function toggleArchiveLike(
  code: string,
  role: PartnerRole,
  targetType: ArchiveTargetType,
  targetId: string
): Promise<void> {
  const cleanId = targetId.trim().slice(0, 80);
  if (!cleanId) throw new Error("INVALID_TARGET");
  const safeType: ArchiveTargetType = targetType === "mission" ? "mission" : "question";
  const now = Date.now();

  const d1 = getD1();
  if (d1) {
    const existing = await d1
      .prepare(
        "SELECT created_at FROM archive_likes WHERE space_code = ? AND target_type = ? AND target_id = ? AND role = ?"
      )
      .bind(code, safeType, cleanId, role)
      .first<{ created_at: number }>();

    if (existing) {
      await d1
        .prepare(
          "DELETE FROM archive_likes WHERE space_code = ? AND target_type = ? AND target_id = ? AND role = ?"
        )
        .bind(code, safeType, cleanId, role)
        .run();
    } else {
      await d1
        .prepare(
          "INSERT INTO archive_likes (space_code, target_type, target_id, role, created_at) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(code, safeType, cleanId, role, now)
        .run();
    }
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }

  const local = await readLocalDb();
  if (!local.archiveLikes) local.archiveLikes = [];
  const idx = local.archiveLikes.findIndex(
    (l) =>
      l.space_code === code &&
      l.target_type === safeType &&
      l.target_id === cleanId &&
      l.role === role
  );
  if (idx >= 0) {
    local.archiveLikes.splice(idx, 1);
  } else {
    local.archiveLikes.push({
      space_code: code,
      target_type: safeType,
      target_id: cleanId,
      role,
      created_at: now,
    });
  }
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}

export async function addArchiveComment(
  code: string,
  role: PartnerRole,
  targetType: ArchiveTargetType,
  targetId: string,
  body: string
): Promise<{ id: string; pushSent: number }> {
  const cleanId = targetId.trim().slice(0, 80);
  const cleanBody = body.trim().slice(0, 140);
  if (!cleanId) throw new Error("INVALID_TARGET");
  if (!cleanBody) throw new Error("EMPTY_COMMENT");
  const safeType: ArchiveTargetType = targetType === "mission" ? "mission" : "question";
  const now = Date.now();
  const id = makeId("cmt");

  const space = await getRawSpace(code);
  const senderName =
    role === "a" ? space?.partner_a_name || "Partner" : space?.partner_b_name || "Partner";
  const targetRole: PartnerRole = role === "a" ? "b" : "a";

  const d1 = getD1();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO archive_comments (id, space_code, target_type, target_id, author_role, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(id, code, safeType, cleanId, role, cleanBody, now)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
  } else {
    const local = await readLocalDb();
    if (!local.archiveComments) local.archiveComments = [];
    local.archiveComments.push({
      id,
      space_code: code,
      target_type: safeType,
      target_id: cleanId,
      author_role: role,
      body: cleanBody,
      created_at: now,
    });
    if (local.spaces[code]) local.spaces[code].updated_at = now;
    await writeLocalDb(local);
  }

  const pushSent = await sendPushToPartner(code, targetRole, (partnerLang) => ({
    title: `WeeHours · ${senderName}`,
    body:
      partnerLang === "ko"
        ? `${safeType === "mission" ? "미션" : "1질문"} 코멘트: ${cleanBody}`
        : `Comment on ${safeType === "mission" ? "mission" : "Q&A"}: ${cleanBody}`,
    url: `/?space=${encodeURIComponent(code)}&tab=today`,
    tag: `weehours-cmt-${cleanId}`,
  }));

  return { id, pushSent };
}

export async function deleteArchiveComment(
  code: string,
  role: PartnerRole,
  commentId: string
): Promise<void> {
  const cleanId = commentId.trim().slice(0, 80);
  if (!cleanId) return;
  const now = Date.now();
  const d1 = getD1();
  if (d1) {
    await d1
      .prepare("DELETE FROM archive_comments WHERE id = ? AND space_code = ? AND author_role = ?")
      .bind(cleanId, code, role)
      .run();
    await d1.prepare("UPDATE spaces SET updated_at = ? WHERE code = ?").bind(now, code).run();
    return;
  }
  const local = await readLocalDb();
  if (local.archiveComments) {
    local.archiveComments = local.archiveComments.filter(
      (c) => !(c.id === cleanId && c.space_code === code && c.author_role === role)
    );
  }
  if (local.spaces[code]) local.spaces[code].updated_at = now;
  await writeLocalDb(local);
}
