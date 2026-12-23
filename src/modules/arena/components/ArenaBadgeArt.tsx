"use client";

import { Lock } from "lucide-react";
import { BADGE_ART } from "./badge-art-data";

const BADGE_SYMBOLS: Record<string, string> = {
  FIRST_FLAME: "✦",
  SHARP_MIND: "ϟ",
  UNSTOPPABLE: "◆",
  CONCEPT_MASTER: "✺",
  SUBJECT_SCHOLAR: "▰",
  EXAM_CONQUEROR: "♛",
  COMEBACK_HERO: "↻",
  PHOENIX: "✧",
};

const BADGE_COLORS: Record<string, [string, string]> = {
  FIRST_FLAME: ["#ffd08a", "#9c3510"],
  SHARP_MIND: ["#9fe8ff", "#0b5479"],
  UNSTOPPABLE: ["#ffb3c1", "#8c1838"],
  CONCEPT_MASTER: ["#e2c6ff", "#4c2292"],
  SUBJECT_SCHOLAR: ["#d9f59a", "#3f6212"],
  EXAM_CONQUEROR: ["#fff0a6", "#8a5a05"],
  COMEBACK_HERO: ["#a7f3d0", "#05603f"],
  PHOENIX: ["#ffd0e8", "#8b2252"],
};

export function ArenaBadgeArt({ code, unlocked, size = 72 }: { code: string; unlocked: boolean; size?: number }) {
  if (!unlocked) {
    return <span className="flex items-center justify-center" style={{ width: size, height: size }} aria-hidden="true"><Lock className="size-7 text-muted-foreground" /></span>;
  }
  const artKey = code === "PHOENIX" ? "SECRET_BADGE" : code;
  const suppliedArt = BADGE_ART[artKey as keyof typeof BADGE_ART];
  if (suppliedArt) {
    // The supplied animated SVG is an inline data asset; Next Image cannot preserve its embedded animation.
    return <img src={suppliedArt} alt="Unlocked animated badge" width={size} height={size} className="block object-contain" />; // eslint-disable-line @next/next/no-img-element
  }
  const [light, dark] = BADGE_COLORS[code] ?? ["#d9f59a", "#3f6212"];
  return (
    <svg
      className="arena-badge-art arena-badge-art-unlocked"
      width={size}
      height={size + 3}
      viewBox="0 0 128 132"
      role="img"
      aria-label="Unlocked badge"
    >
      <defs><linearGradient id={`badge-${code}-a`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={light} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      <path d="M64 6 110 32q4 2 4 7v50q0 5-4 7l-46 26-46-26q-4-2-4-7V39q0-5 4-7z" fill={dark} transform="translate(0 7)" />
      <path d="M64 6 110 32q4 2 4 7v50q0 5-4 7l-46 26-46-26q-4-2-4-7V39q0-5 4-7z" fill={`url(#badge-${code}-a)`} />
      <path d="M64 6 110 32q4 2 4 7v50q0 5-4 7l-46 26-46-26q-4-2-4-7V39q0-5 4-7z" fill="none" stroke="white" strokeOpacity=".3" strokeWidth="2" />
      <circle cx="64" cy="65" r="28" fill="white" fillOpacity=".18" />
      {code === "FIRST_FLAME" ? (
        <g className="arena-badge-flame" transform="translate(42 38)">
          <path d="M24 2c2 13 18 18 18 34a18 18 0 1 1-36 0c0-8 4-14 10-19 0 6 3 9 7 10-3-10 0-18 1-25Z" fill="white" />
          <path d="M24 19c1 8 9 12 9 20a9 9 0 1 1-18 0c0-4 2-8 5-11 0 3 2 5 4 6-1-6 0-10 0-15Z" fill={light} />
        </g>
      ) : (
        <text x="64" y="78" textAnchor="middle" fontSize="34" fontWeight="700" fill="white">{BADGE_SYMBOLS[code] ?? "✦"}</text>
      )}
    </svg>
  );
}
