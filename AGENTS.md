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
6. **Non-Repeating Bilingual Daily Questions**: AI question generation avoids duplicates, outputs both Korean and English (`question_ko`, `question_en`), and seamlessly falls back to the 120+ curated bilingual question pool when `GEMINI_API_KEY` is absent or rate-limited.
7. **Stage 2 (`advanced-app`) Ergonomics & Idle Power Saving**: Preserve View Transitions API, axis-locked bucket swipe, velocity swipe-down modals, micro haptics, short Web Audio chime with immediate `AudioContext.close()`, and `data-app-idle` / `data-modal-open` GPU animation & 1s timer pausing.

## Verification Commands
```bash
npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
```
