# WeeHours — Project Rules & Invariants

## Product Brief
- **App Name**: WeeHours
- **One-line Purpose**: 10시간 떨어진 두 사람의 하늘·기상/취침 리듬·아침 미션·목소리·버킷리스트를 하루 한 번씩 이어주는 커플 전용 PWA
- **Default Cities**: Kangaroo Point, Brisbane (`Australia/Brisbane`, `-27.4793, 153.0357`) & Motherwell, Scotland (`Europe/London`, `55.7897, -3.9912`) — both editable per partner via Open-Meteo city search.
- **Tech Stack**: Next.js 16 (App Router SPA + API Routes), React 19, TypeScript, Tailwind CSS v4, Cloudflare Pages + Custom Worker + Cloudflare D1 (`weehours-db`), Web Push (RFC 8291 + VAPID ES256), Open-Meteo (keyless weather/geocoding), Gemini API (daily non-repeating bilingual question generation with curated fallback).

## Core Invariants (Must Preserve)
1. **No Reunion D-Day Counter**: Never add a "next meet-up D-Day" or countdown timer anywhere in the Bucket tab or Sky tab (explicitly excluded by user).
2. **Custom Wake/Sleep Overlap Schedule**: Both partners set their own average wake-up and bedtime (`wakeTime`, `sleepTime`, supporting midnight-crossing schedules) on entry and in Settings. DualSkyCard must compute the shared awake window strictly from those schedules.
3. **Today's Question Mood Sticker (Same-Day Edit Only)**: Cute SVG mood stickers attach to `daily_questions` (`mood_a`, `mood_b`), NOT the Dual Sky header. Server (`set_question_mood`) must reject edits when `date_key !== todayUtcDateKey()`, and partner's sticker must stay hidden until both partners answer.
4. **Once-a-Day One-Tap Signal + Real Web Push**: Each partner can send at most **one** signal per local calendar day (`YYYY-MM-DD`). Sending a signal dispatches a real RFC 8291 Web Push notification to the partner's subscribed device(s) localized to their saved language.
5. **Bi-Directional Mission Image Support**: Outgoing morning missions support an optional reference photo (`prompt_photo_data_url`), and incoming missions complete with a client-compressed photo saved to the Polaroid Archive with both cities' time and weather stamps.
6. **Non-Repeating Bilingual Daily Questions & 1x/Day Refresh Cap**: Each profile (`a`, `b`) can refresh today's question at most **once per day** (`refreshed_a`, `refreshed_b`), and refresh is permanently locked as soon as either partner has answered. AI question generation avoids duplicates, outputs both KO and EN, and falls back to the 120+ curated bilingual question pool seamlessly.
7. **Voice Drop Archive & Clean Settings**: Voice drops live in the unified Today Archive (`Polaroids | Voice Drops`, 60-item retention), never cluttering the Sky home screen. Never expose a profile role switcher inside Settings.
8. **Near-Real-Time Partner Sync & Upfront Permissions**: Poll lightweight `?ping=1` every 3s while visible (0 requests when hidden) to pull partner updates immediately. Request Notification & Microphone permissions once up front on first space entry via `PermissionsModal`.
9. **Zero Unicode Emojis & Native Motion**: Strictly zero unicode emojis in UI/copy (use Lucide icons + bespoke custom SVG graphics only). Preserve directional spring tab transitions, sliding nav indicator, swipe gestures, and `data-app-idle` GPU pausing.

## Verification Commands
```bash
npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
```
