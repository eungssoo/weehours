export type PartnerRole = "a" | "b";
export type AppLang = "ko" | "en";
export type AppTab = "sky" | "today" | "bucket";

export type MoodId =
  | "cozy"
  | "sunny"
  | "sleepy"
  | "missing"
  | "hyped"
  | "rainy"
  | "coffee"
  | "focused"
  | "hungry"
  | "starry";

export type SignalTag = "thinking" | "morning" | "night" | "miss";

export type BucketCategory = "food" | "places" | "cozy" | "adventure";

export interface CityConfig {
  name: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface PartnerProfile {
  role: PartnerRole;
  name: string;
  city: CityConfig;
  wakeTime: string; // HH:MM (24h, e.g. "07:30")
  sleepTime: string; // HH:MM (24h, e.g. "23:30" or "01:00")
  mood: MoodId;
  moodNote: string;
  moodUpdatedAt: number;
}

export interface SignalEntry {
  id: string;
  senderRole: PartnerRole;
  localDate: string;
  tag: SignalTag;
  message?: string;
  createdAt: number;
}

export interface VoiceDropEntry {
  id: string;
  senderRole: PartnerRole;
  audioDataUrl: string;
  durationMs: number;
  caption: string;
  senderLocalTime: string;
  partnerLocalTime: string;
  createdAt: number;
}

export interface MissionEntry {
  id: string;
  dateKey: string;
  targetRole: PartnerRole;
  authorRole: PartnerRole;
  promptText: string;
  promptPhotoDataUrl: string | null;
  photoDataUrl: string | null;
  caption: string;
  stampATime: string;
  stampAWeather: string;
  stampBTime: string;
  stampBWeather: string;
  completedAt: number | null;
  createdAt: number;
}

export interface DailyQuestionEntry {
  id: string;
  dateKey: string;
  category: string;
  questionKo: string;
  questionEn: string;
  source: "ai" | "curated";
  myMood: MoodId | null;
  partnerMood: MoodId | null; // null until unlocked
  editableToday: boolean;
  myRefreshUsed: boolean;
  canRefresh: boolean;
  myAnswer: string | null;
  myAnsweredAt: number | null;
  partnerAnswered: boolean;
  partnerAnswer: string | null; // null until BOTH have answered!
  partnerAnsweredAt: number | null;
  unlocked: boolean;
  createdAt: number;
}

export interface BucketItemEntry {
  id: string;
  title: string;
  category: BucketCategory;
  note: string;
  addedBy: PartnerRole;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export type ArchiveTargetType = "question" | "mission";

export interface ArchiveLikeEntry {
  targetType: ArchiveTargetType;
  targetId: string;
  role: PartnerRole;
}

export interface ArchiveCommentEntry {
  id: string;
  targetType: ArchiveTargetType;
  targetId: string;
  authorRole: PartnerRole;
  body: string;
  createdAt: number;
}

export interface SpaceSnapshot {
  code: string;
  hasPin: boolean;
  partnerA: PartnerProfile;
  partnerB: PartnerProfile;
  signals: SignalEntry[];
  voiceDrops: VoiceDropEntry[];
  missions: MissionEntry[];
  todayQuestion: DailyQuestionEntry | null;
  pastQuestions: DailyQuestionEntry[];
  bucketItems: BucketItemEntry[];
  archiveLikes: ArchiveLikeEntry[];
  archiveComments: ArchiveCommentEntry[];
  updatedAt: number;
}

export interface WeatherSnapshot {
  temperature: number;
  weatherCode: number;
  isDay: boolean;
  windSpeed: number;
  sunrise: string;
  sunset: string;
  fetchedAt: number;
}
