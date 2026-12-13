"use client";

import type { CSSProperties, ReactNode } from "react";
import { artFor, type ArtPiece } from "@/lib/artist-art";
import type { ThemeId } from "@/lib/themes";

/*
 * Theme decorations: each artist's logos and masks (listed in
 * lib/artist-art.ts) mixed with small original drawings, scattered around the
 * page.
 */
const art = (children: ReactNode) => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    {children}
  </svg>
);

const mask = art(
  <>
    <path
      d="M32 4C19 4 10 14 10 29c0 16 10 29 22 31 12-2 22-15 22-31C54 14 45 4 32 4Z"
      fill="#f4ede1"
    />
    <path
      d="M32 4C19 4 10 14 10 29c0 16 10 29 22 31-8-6-12-17-12-29S24 9 32 4Z"
      fill="#d9cfbf"
    />
    <path d="M16 27c4-5 11-5 14 1-4 4-10 4-14-1Z" fill="#140a0c" />
    <path d="M48 27c-4-5-11-5-14 1 4 4 10 4 14-1Z" fill="#140a0c" />
    <path
      d="M23 31c0 4-1 8 0 13M41 31c0 4 1 8 0 13"
      stroke="#a3121c"
      strokeWidth="1.6"
      strokeLinecap="round"
      fill="none"
    />
    <path d="M32 30v12" stroke="#cbbfae" strokeWidth="1.5" />
  </>,
);
const moth = art(
  <>
    <path d="M31 27C20 11 5 13 7 26c2 9 14 10 24 4Z" fill="#cbb89e" />
    <path d="M33 27C44 11 59 13 57 26c-2 9-14 10-24 4Z" fill="#cbb89e" />
    <path d="M31 34c-9 1-17 8-13 15 4 5 11-2 13-11Z" fill="#a8927a" />
    <path d="M33 34c9 1 17 8 13 15-4 5-11-2-13-11Z" fill="#a8927a" />
    <circle cx="19" cy="24" r="3.5" fill="#6e2a24" />
    <circle cx="45" cy="24" r="3.5" fill="#6e2a24" />
    <ellipse cx="32" cy="33" rx="3" ry="13" fill="#3a2924" />
    <path
      d="M31 21c-2-5-6-9-10-10M33 21c2-5 6-9 10-10"
      stroke="#3a2924"
      strokeWidth="1.4"
      fill="none"
    />
  </>,
);
const candle = art(
  <>
    <rect x="25" y="28" width="14" height="32" rx="2" fill="#efe5d2" />
    <path d="M25 30h14v4c-2 0-2 6-4 6s-1-4-3-4-1 9-3 9-2-11-4-11Z" fill="#fff8ea" />
    <path d="M32 28v-5" stroke="#3a2924" strokeWidth="1.6" />
    <path d="M32 5c5 7 7 11 7 15a7 7 0 0 1-14 0c0-4 2-8 7-15Z" fill="#ffad42" />
    <path d="M32 12c2 4 3 6 3 8a3 3 0 0 1-6 0c0-2 1-4 3-8Z" fill="#fff4c9" />
  </>,
);
const moon = art(
  <path d="M40 6a26 26 0 1 0 18 36A21 21 0 1 1 40 6Z" fill="#f1ddb0" />,
);

const tape = art(
  <g transform="rotate(-18 32 32)">
    <rect x="-8" y="23" width="80" height="18" fill="#fde21a" />
    {[-6, 6, 18, 30, 42, 54, 66].map((x) => (
      <path key={x} d={`M${x} 23h6l-8 18h-6Z`} fill="#16130f" />
    ))}
  </g>,
);
const plane = art(
  <>
    <path d="M4 30 60 8 38 57 30 36Z" fill="#f4f1e8" />
    <path d="M30 36 60 8 35 50Z" fill="#d1c9b8" />
    <path d="M30 36 60 8" stroke="#a9a08e" strokeWidth="1" />
  </>,
);
const beanie = art(
  <>
    <circle cx="32" cy="10" r="6" fill="#e2382c" />
    <path d="M9 42C9 24 19 14 32 14s23 10 23 28Z" fill="#d4261c" />
    <rect x="6" y="38" width="52" height="15" rx="4" fill="#ad1a13" />
    {[14, 22, 30, 38, 46].map((x) => (
      <path key={x} d={`M${x + 2} 40v11`} stroke="#8d140f" strokeWidth="2" />
    ))}
  </>,
);
const balaclava = art(
  <>
    <path
      d="M32 4C18 4 10 16 10 32c0 16 9 28 22 28s22-12 22-28C54 16 46 4 32 4Z"
      fill="#19181c"
    />
    <rect x="16" y="23" width="32" height="11" rx="5.5" fill="#e6bf9f" />
    <circle cx="24" cy="28.5" r="2.4" fill="#19181c" />
    <circle cx="40" cy="28.5" r="2.4" fill="#19181c" />
    <ellipse cx="32" cy="46" rx="6" ry="4" fill="#e6bf9f" />
    <path d="M28 46h8" stroke="#a8604f" strokeWidth="1.6" />
  </>,
);

const skate = art(
  <>
    <path d="M15 6h15l2 23c9 2 17 6 19 15H13Z" fill="#fbfbff" />
    <path d="M15 6h15l1 9H15Z" fill="#ffd3e4" />
    <path
      d="M19 19h9M19 24h10M19 29h10"
      stroke="#e86d9b"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M17 44v7M45 44v7" stroke="#b9c8dc" strokeWidth="3" />
    <path d="M7 52h47c3 0 5-2 5-4" stroke="#c9d8ea" strokeWidth="3.2" fill="none" strokeLinecap="round" />
  </>,
);
const puck = art(
  <>
    <path d="M8 28v9c0 5 11 9 24 9s24-4 24-9v-9Z" fill="#141418" />
    <ellipse cx="32" cy="28" rx="24" ry="9" fill="#2c2c33" />
    <path d="M58 6 30 44h-8" stroke="#d9a46b" strokeWidth="4" fill="none" strokeLinecap="round" />
  </>,
);
const heart = art(
  <path
    d="M32 56C14 42 6 32 6 21a13 13 0 0 1 26-5 13 13 0 0 1 26 5c0 11-8 21-26 35Z"
    fill="#ff5c93"
  />,
);
const sparkle = art(
  <path
    d="M32 2c3 18 12 27 30 30-18 3-27 12-30 30-3-18-12-27-30-30 18-3 27-12 30-30Z"
    fill="#ffe3f0"
  />,
);

const drawings: Record<ThemeId, ReactNode[]> = {
  sleep: [mask, moth, candle, moon],
  pilots: [tape, plane, beanie, balaclava],
  tate: [skate, heart, puck, sparkle],
};

type Spot = readonly [left: number, top: number, size: number, turn: number, wait: number];

// Centres in %, size, rotation, animation delay
const pageSpots: Spot[] = [
  [6, 22, 8, -14, 0],
  [16, 35, 5, 12, -3],
  [8, 53, 8, 8, -6],
  [19, 67, 6, -10, -2],
  [10, 81, 5, 18, -5],
  [27, 15, 5, 6, -1],
  [88, 22, 8, 14, -4],
  [79, 35, 5, -8, -2],
  [90, 49, 8, -16, 0],
  [81, 64, 6, 10, -6],
  [90, 78, 5, -6, -3],
  [72, 14, 5, -12, -5],
  [34, 89, 4.5, 10, -1],
  [66, 89, 5, -14, -4],
];

function Piece({
  spot,
  art,
  drawing,
  className,
  stretch,
}: {
  spot: Spot;
  art: ArtPiece | null;
  drawing: ReactNode;
  className: string;
  /** How much wider a wide logo may be than a square piece */
  stretch: number;
}) {
  const [left, top, size, turn, wait] = spot;
  // Wide logos get more room so their lettering stays readable.
  const ratio = art?.ratio ?? 1;
  const width = ratio > 1.5 ? size * stretch : size;
  return (
    <span
      className={className + (art?.card ? " card" : "") + (art ? " logo" : "")}
      style={
        {
          left: left + "%",
          top: top + "%",
          aspectRatio: String(ratio),
          "--size": width,
          "--turn": turn + "deg",
          animationDelay: wait + "s",
        } as CSSProperties
      }
    >
      {art ? <img src={art.src} alt="" draggable={false} /> : drawing}
    </span>
  );
}

// Even slots get a logo, odd slots a drawing.
function fill(spots: Spot[], theme: ThemeId, place: "page" | "jar") {
  const art = artFor(theme, place);
  const draw = drawings[theme];
  return spots.map((spot, i) => ({
    spot,
    art: art.length && i % 2 === 0 ? art[(i / 2) % art.length] : null,
    drawing: draw[i % draw.length],
  }));
}

export function SceneMotifs({ theme }: { theme: ThemeId }) {
  return (
    <div className="motifs" aria-hidden="true" key={theme}>
      {fill(pageSpots, theme, "page").map((p, i) => (
        <Piece key={i} {...p} className="motif" stretch={2} />
      ))}
    </div>
  );
}
