// The drawings for screens with nothing to show yet. Inline SVG in the theme's
// colours, so they follow light and dark and add no files to load.

import type { ReactNode } from "react";

export type Art =
  "alerts" | "monitors" | "servers" | "projects" | "records" | "search" | "people";

const card = "fill-card stroke-border";
const line = "fill-muted-foreground/25";
const accent = "fill-primary";
const soft = "fill-primary/15";
const stroke = "fill-none stroke-primary";

const SCENES: Record<Art, ReactNode> = {
  people: (
    <>
      <circle cx="120" cy="84" r="72" className={soft} />
      <circle cx="66" cy="76" r="16" className={card} />
      <path d="M40 126c0-18 12-28 26-28s26 10 26 28z" className={card} />
      <circle cx="174" cy="76" r="16" className={card} />
      <path d="M148 126c0-18 12-28 26-28s26 10 26 28z" className={card} />
      <circle
        cx="120"
        cy="66"
        r="22"
        className="fill-card stroke-primary"
        strokeWidth="3"
      />
      <path
        d="M82 138c0-26 17-40 38-40s38 14 38 40z"
        className="fill-card stroke-primary"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="160" cy="40" r="16" className={accent} />
      <path
        d="M160 32v16M152 40h16"
        className="fill-none stroke-primary-foreground"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  alerts: (
    <>
      <circle cx="120" cy="82" r="62" className={soft} />
      <circle cx="120" cy="82" r="78" className={`${stroke} opacity-20`} />
      <path
        d="M120 40c-20 0-32 15-32 36v18l-10 14h84l-10-14V76c0-21-12-36-32-36z"
        className="fill-card stroke-primary"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M108 114a12 12 0 0 0 24 0z" className={accent} />
      <circle cx="120" cy="36" r="6" className={accent} />
      <path
        d="M101 80c4 5 10 5 14 0M125 80c4 5 10 5 14 0"
        className={stroke}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M170 42h14l-14 16h14M190 20h10l-10 11h10"
        className={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  monitors: (
    <>
      <rect x="34" y="24" width="172" height="108" rx="12" className={card} />
      <circle cx="48" cy="38" r="3" className={accent} />
      <circle cx="58" cy="38" r="3" className={line} />
      <circle cx="68" cy="38" r="3" className={line} />
      <path d="M34 50h172" className="stroke-border" />
      <path
        d="M46 94h32l10-24 16 46 14-62 14 52 8-12h54"
        className={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="104" y="132" width="32" height="12" className={line} />
      <rect x="84" y="144" width="72" height="6" rx="3" className={line} />
      <circle cx="204" cy="28" r="18" className={accent} />
      <path
        d="m196 28 6 6 11-12"
        className="fill-none stroke-primary-foreground"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  servers: (
    <>
      <ellipse cx="120" cy="146" rx="90" ry="8" className={soft} />
      {[26, 66, 106].map((y, index) => (
        <g key={y}>
          <rect x="62" y={y} width="116" height="34" rx="8" className={card} />
          <circle cx="78" cy={y + 17} r="4" className={index === 2 ? line : accent} />
          <circle cx="90" cy={y + 17} r="4" className={line} />
          <rect x="116" y={y + 14} width="48" height="6" rx="3" className={line} />
        </g>
      ))}
      <path
        d="M62 43H40v80h22M178 83h24v-48"
        className={`${stroke} opacity-60`}
        strokeWidth="2.5"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <circle cx="202" cy="30" r="14" className={soft} />
      <circle cx="202" cy="30" r="6" className={accent} />
    </>
  ),
  projects: (
    <>
      <ellipse cx="120" cy="146" rx="90" ry="8" className={soft} />
      <rect
        x="58"
        y="30"
        width="100"
        height="90"
        rx="10"
        className={card}
        transform="rotate(-9 108 75)"
      />
      <path
        d="M66 50a8 8 0 0 1 8-8h32l12 14h54a8 8 0 0 1 8 8v66a8 8 0 0 1-8 8H74a8 8 0 0 1-8-8z"
        className="fill-card stroke-primary"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="82" y="76" width="56" height="7" rx="3.5" className={line} />
      <rect x="82" y="92" width="76" height="7" rx="3.5" className={line} />
      <circle cx="180" cy="128" r="18" className={accent} />
      <path
        d="M180 119v18M171 128h18"
        className="stroke-primary-foreground"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  records: (
    <>
      <circle cx="120" cy="80" r="66" className={soft} />
      <rect x="70" y="20" width="92" height="120" rx="10" className={card} />
      {[42, 58, 74, 90].map((y, index) => (
        <rect
          key={y}
          x="84"
          y={y}
          width={index % 2 ? 46 : 64}
          height="7"
          rx="3.5"
          className={line}
        />
      ))}
      <circle
        cx="156"
        cy="104"
        r="24"
        className="fill-card stroke-primary"
        strokeWidth="5"
      />
      <path d="m173 121 18 18" className={stroke} strokeWidth="8" strokeLinecap="round" />
    </>
  ),
  search: (
    <>
      <circle cx="120" cy="80" r="66" className={soft} />
      <circle
        cx="120"
        cy="80"
        r="46"
        className="fill-card stroke-primary"
        strokeWidth="3"
      />
      <path d="m140 60-12 28-28 12 12-28z" className={accent} />
      <circle cx="120" cy="80" r="5" className="fill-card" />
      <path
        d="M120 40v8M120 112v8M80 80h8M152 80h8"
        className="stroke-muted-foreground/40"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
};

export function Illustration({ art }: { art: Art }) {
  return (
    <svg
      viewBox="0 0 240 160"
      className="h-auto w-64 max-w-full sm:w-80"
      aria-hidden="true"
    >
      {SCENES[art]}
    </svg>
  );
}
