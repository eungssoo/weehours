"use client";

import type { MoodId } from "@/types/weehours";

export const ALL_MOODS: MoodId[] = [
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
];

export function MoodSticker({
  mood,
  size = 44,
  className = "",
}: {
  mood: MoodId;
  size?: number;
  className?: string;
}) {
  switch (mood) {
    case "cozy":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="24" fill="#FDE6C4" />
          <path d="M12 40c4 9 12 16 20 16s16-7 20-16c-5 3-12 4-20 4s-15-1-20-4z" fill="#E88D67" />
          <path d="M16 42h32v5c0 4-7 7-16 7s-16-3-16-7v-5z" fill="#F4A261" />
          <path d="M23 30c1.2-2.2 3.8-2.2 5 0" stroke="#3B2F2F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M36 30c1.2-2.2 3.8-2.2 5 0" stroke="#3B2F2F" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="34" r="3" fill="#F29E9E" fillOpacity="0.65" />
          <circle cx="44" cy="34" r="3" fill="#F29E9E" fillOpacity="0.65" />
          <path d="M29 35c1.5 2 4.5 2 6 0" stroke="#3B2F2F" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 10c1 3 3 4 2 7M32 8c1 3 3 4 2 7M42 10c1 3 3 4 2 7" stroke="#F4A261" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.7" />
        </svg>
      );

    case "sunny":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <g stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round">
            <line x1="32" y1="6" x2="32" y2="12" />
            <line x1="32" y1="52" x2="32" y2="58" />
            <line x1="6" y1="32" x2="12" y2="32" />
            <line x1="52" y1="32" x2="58" y2="32" />
            <line x1="13.5" y1="13.5" x2="18" y2="18" />
            <line x1="46" y1="46" x2="50.5" y2="50.5" />
            <line x1="50.5" y1="13.5" x2="46" y2="18" />
            <line x1="18" y1="46" x2="13.5" y2="50.5" />
          </g>
          <circle cx="32" cy="32" r="17" fill="#FDE047" />
          <circle cx="26" cy="30" r="2.2" fill="#422006" />
          <circle cx="38" cy="30" r="2.2" fill="#422006" />
          <circle cx="22" cy="34" r="2.8" fill="#FB923C" fillOpacity="0.55" />
          <circle cx="42" cy="34" r="2.8" fill="#FB923C" fillOpacity="0.55" />
          <path d="M27.5 35.5c2 3 7 3 9 0" stroke="#422006" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "sleepy":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M40 12c-13.5 0-24 10.5-24 24s10.5 22 24 22c6.5 0 12-2.6 16-6.8-3.8 1.2-8.2 1.2-12.5-.6-10.2-4.3-15-16-10.7-26.2 1.7-4 4.5-7.2 8-9.4-0.3-1.8-.5-3-.8-3z" fill="#CBD5F5" />
          <circle cx="30" cy="35" r="19" fill="#DBEAFE" />
          <path d="M21 34c2 2.2 4.5 2.2 6.5 0" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M33.5 34c2 2.2 4.5 2.2 6.5 0" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="30.5" cy="40" rx="2.6" ry="3.2" fill="#93C5FD" stroke="#1E293B" strokeWidth="1.8" />
          <path d="M45 14h8l-8 8h8" stroke="#93C5FD" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M52 24h5l-5 5h5" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "missing":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 54S12 41.5 12 25.5C12 17.5 18 12 24.5 12c4 0 6.5 2 7.5 4.2C33 14 35.5 12 39.5 12 46 12 52 17.5 52 25.5 52 41.5 32 54 32 54z" fill="#FDA4AF" />
          <circle cx="25" cy="28" r="2.5" fill="#4C0519" />
          <circle cx="39" cy="28" r="2.5" fill="#4C0519" />
          <circle cx="24" cy="27" r="0.9" fill="#FFFFFF" />
          <circle cx="38" cy="27" r="0.9" fill="#FFFFFF" />
          <circle cx="21" cy="33" r="2.8" fill="#FB7185" fillOpacity="0.65" />
          <circle cx="43" cy="33" r="2.8" fill="#FB7185" fillOpacity="0.65" />
          <path d="M29 35.5c1.5 1.8 4.5 1.8 6 0" stroke="#4C0519" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "hyped":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 7l6.4 13 14.4 2.1-10.4 10.1 2.5 14.3L32 39.7 19.1 46.5l2.5-14.3L11.2 22.1l14.4-2.1L32 7z" fill="#FDE047" stroke="#F59E0B" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="26.5" cy="29" r="2.2" fill="#451A03" />
          <circle cx="37.5" cy="29" r="2.2" fill="#451A03" />
          <path d="M27.5 34c2 3.2 7 3.2 9 0z" fill="#EF4444" stroke="#451A03" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="14" cy="14" r="2.5" fill="#F472B6" />
          <circle cx="51" cy="14" r="2.5" fill="#38BDF8" />
          <circle cx="52" cy="48" r="2" fill="#A78BFA" />
        </svg>
      );

    case "rainy":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M18 42h28a11 11 0 0 0 1-21.9A15 15 0 0 0 18.2 17 11.5 11.5 0 0 0 18 42z" fill="#94A3B8" />
          <path d="M19 40h26a10 10 0 0 0 1-19.9A13.5 13.5 0 0 0 19.8 18 10 10 0 0 0 19 40z" fill="#CBD5E1" />
          <circle cx="26" cy="29" r="2" fill="#1E293B" />
          <circle cx="38" cy="29" r="2" fill="#1E293B" />
          <path d="M29 34.5c1.5-1.4 4.5-1.4 6 0" stroke="#1E293B" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M23 47l-2 6M32 48l-2 6M41 47l-2 6" stroke="#60A5FA" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case "coffee":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M24 12c0 3 2.5 4 2.5 7M32 10c0 3 2.5 4 2.5 7M40 12c0 3 2.5 4 2.5 7" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.8" />
          <rect x="14" y="23" width="32" height="28" rx="9" fill="#F5E6D3" />
          <path d="M46 28h5a5 5 0 0 1 0 10h-5" stroke="#F5E6D3" strokeWidth="4.2" strokeLinecap="round" />
          <ellipse cx="30" cy="24" rx="14" ry="3.2" fill="#92400E" />
          <circle cx="24.5" cy="36" r="2.1" fill="#451A03" />
          <circle cx="35.5" cy="36" r="2.1" fill="#451A03" />
          <circle cx="21" cy="39.5" r="2.4" fill="#FCA5A5" fillOpacity="0.65" />
          <circle cx="39" cy="39.5" r="2.4" fill="#FCA5A5" fillOpacity="0.65" />
          <path d="M27.5 40.5c1.5 1.8 3.5 1.8 5 0" stroke="#451A03" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case "focused":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="33" r="22" fill="#A7F3D0" />
          <rect x="16" y="25" width="13" height="10" rx="4" fill="#ECFDF5" stroke="#064E3B" strokeWidth="2.4" />
          <rect x="35" y="25" width="13" height="10" rx="4" fill="#ECFDF5" stroke="#064E3B" strokeWidth="2.4" />
          <line x1="29" y1="30" x2="35" y2="30" stroke="#064E3B" strokeWidth="2.4" />
          <circle cx="22.5" cy="30" r="2" fill="#064E3B" />
          <circle cx="41.5" cy="30" r="2" fill="#064E3B" />
          <path d="M28 41h8" stroke="#064E3B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "hungry":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="22" fill="#FED7AA" />
          <path d="M18 22c3-7 25-7 28 0" fill="#FB923C" />
          <circle cx="24.5" cy="31" r="2.3" fill="#431407" />
          <circle cx="39.5" cy="31" r="2.3" fill="#431407" />
          <path d="M26 38c2 4.5 10 4.5 12 0z" fill="#EF4444" stroke="#431407" strokeWidth="2" strokeLinejoin="round" />
          <path d="M35 41.5c1.5 2.5 4 2.5 4 0" fill="#FB7185" />
          <circle cx="20" cy="35.5" r="2.8" fill="#F97316" fillOpacity="0.45" />
          <circle cx="44" cy="35.5" r="2.8" fill="#F97316" fillOpacity="0.45" />
        </svg>
      );

    case "starry":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="23" fill="#312E81" />
          <circle cx="32" cy="32" r="19" fill="#4338CA" />
          <circle cx="25" cy="30" r="2.3" fill="#FEF3C7" />
          <circle cx="39" cy="30" r="2.3" fill="#FEF3C7" />
          <circle cx="21" cy="35" r="2.8" fill="#F472B6" fillOpacity="0.5" />
          <circle cx="43" cy="35" r="2.8" fill="#F472B6" fillOpacity="0.5" />
          <path d="M28.5 36.5c1.8 2 5.2 2 7 0" stroke="#FEF3C7" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 16l1.5 3.5L21 21l-3.5 1.5L16 26l-1.5-3.5L11 21l3.5-1.5L16 16z" fill="#FDE68A" />
          <circle cx="48" cy="18" r="2" fill="#FDE68A" />
          <circle cx="50" cy="44" r="1.6" fill="#C7D2FE" />
        </svg>
      );
  }
}
