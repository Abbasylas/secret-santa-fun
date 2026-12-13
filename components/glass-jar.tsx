import type { ReactNode } from "react";
import { BODY_PATH, JAR_CENTER, halfWidth } from "@/lib/jar-geometry";
import type { ThemeId } from "@/lib/themes";

/*
 * The jar, drawn as layered SVG glass in a 900 × 900 box:
 * back wall → snow → letters made from the artist's photos → fairy lights →
 * glass shading and highlights → rim with snow → the velvet bow.
 */

type Photo = { src: string; fit: "slice" | "meet"; bg?: string };

const photos: Record<ThemeId, Photo[]> = {
  sleep: [
    { src: "/letters/sleep/mask.webp", fit: "slice" },
    { src: "/letters/sleep/logo.webp", fit: "meet", bg: "#ffffff" },
  ],
  pilots: [
    { src: "/letters/pilots/trench.webp", fit: "slice" },
    { src: "/letters/pilots/logo.webp", fit: "slice" },
  ],
  tate: [
    { src: "/letters/tate/logo-square.webp", fit: "slice" },
    { src: "/letters/tate/logo.webp", fit: "meet", bg: "#000000" },
  ],
};

const seals: Record<ThemeId, [string, string]> = {
  sleep: ["#8e1420", "#5a0910"],
  pilots: ["#e0b400", "#9c7800"],
  tate: ["#d0246c", "#8a0f44"],
};

// Small deterministic random generator so server and browser agree.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function Picture({
  photo,
  x,
  y,
  w,
  h,
}: {
  photo: Photo;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill={photo.bg ?? "#222"} />
      <image
        href={photo.src}
        x={x}
        y={y}
        width={w}
        height={h}
        preserveAspectRatio={
          photo.fit === "slice" ? "xMidYMid slice" : "xMidYMid meet"
        }
      />
    </>
  );
}

function Seal({ x, y, theme }: { x: number; y: number; theme: ThemeId }) {
  const [light, dark] = seals[theme];
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M0-15c5 0 7 3 10 4s5 5 5 9-2 7-4 9-5 5-11 5-8-3-10-5-5-5-5-10 3-8 6-10 4-2 9-2Z"
        fill={dark}
      />
      <circle r="10.5" fill={light} />
      <circle r="7" fill="none" stroke={dark} strokeWidth="1.6" opacity="0.7" />
      <path d="M-4-2l4-4 4 4-4 4Z" fill={dark} opacity="0.6" />
    </g>
  );
}

/** Envelope with the photo printed large on the front and a stamp. */
function Envelope({ photo, theme }: { photo: Photo; theme: ThemeId }) {
  return (
    <>
      <rect x="-100" y="-66" width="200" height="132" rx="5" fill="url(#gj-paper)" />
      <rect x="-92" y="-58" width="112" height="116" fill="#fff" />
      <Picture photo={photo} x={-88} y={-54} w={104} h={108} />
      <rect x="46" y="-56" width="40" height="46" fill="#fff" stroke="#d8cbb2" strokeDasharray="3 2" />
      <Picture photo={photo} x={50} y={-52} w={32} h={38} />
      <circle cx="44" cy="-22" r="16" fill="none" stroke="#6d5a48" strokeWidth="1.4" opacity="0.5" />
      <path
        d="M30 4h56M30 20h50M30 36h42"
        stroke="#8a7762"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.55"
      />
      <Seal x={70} y={52} theme={theme} />
    </>
  );
}

/** Folded letter: the photo printed at the top, handwriting below. */
function Letter({ photo, theme }: { photo: Photo; theme: ThemeId }) {
  return (
    <>
      <rect x="-74" y="-96" width="148" height="192" rx="3" fill="url(#gj-paper)" />
      <Picture photo={photo} x={-62} y={-84} w={124} h={110} />
      <path
        d="M-58 42c10-4 20 3 30-1s20 3 32-1 18 2 30-1M-58 58c12-3 22 3 34-1s22 2 36-1M-58 74c10-3 18 2 28-1s16 2 24 0"
        stroke="#5d4a3a"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        opacity="0.55"
      />
      <rect x="-74" y="30" width="148" height="10" fill="url(#gj-crease)" />
      <Seal x={52} y={78} theme={theme} />
    </>
  );
}

/** Polaroid-style card held with a strip of tape. */
function Card({ photo }: { photo: Photo }) {
  return (
    <>
      <rect x="-72" y="-84" width="144" height="170" rx="3" fill="#fdfbf6" />
      <Picture photo={photo} x={-62} y={-74} w={124} h={124} />
      <path d="M-40 70c14-5 26 4 40-1s20 3 34-1" stroke="#3d3a52" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.6" />
      <rect x="-26" y="-94" width="52" height="20" fill="#f3e9c9" opacity="0.75" transform="rotate(-6)" />
    </>
  );
}

type Placed = {
  kind: number;
  photo: Photo;
  x: number;
  y: number;
  turn: number;
  scale: number;
  shade: number;
};

function pile(theme: ThemeId): Placed[] {
  const rand = random(theme.length * 977 + theme.charCodeAt(0) * 31);
  const list = photos[theme];
  const placed: Placed[] = [];
  let n = 0;
  // Bottom rows first, so the letters higher up rest on top of them.
  for (let row = 0; row < 6; row++) {
    const y = 846 - row * 82;
    const span = halfWidth(y) - 50;
    const count = Math.max(2, Math.round((span * 2) / 185));
    for (let i = 0; i < count; i++) {
      const x =
        JAR_CENTER - span + ((i + 0.5) * (span * 2)) / count + (rand() - 0.5) * 50;
      placed.push({
        kind: (n + row) % 3,
        photo: list[(n * 7 + row) % list.length],
        x,
        y: y + (rand() - 0.5) * 34,
        turn: (rand() - 0.5) * 70,
        scale: 1.02 + rand() * 0.26,
        shade: rand() * 0.24,
      });
      n++;
    }
  }
  return placed;
}

const strands = [
  [
    [40, 470],
    [180, 420],
    [320, 505],
    [470, 440],
    [620, 520],
    [800, 455],
  ],
  [
    [55, 640],
    [190, 700],
    [330, 610],
    [480, 705],
    [630, 625],
    [810, 690],
  ],
  [
    [140, 805],
    [290, 760],
    [440, 818],
    [590, 765],
    [735, 812],
  ],
  [
    [150, 360],
    [300, 345],
    [450, 380],
    [600, 340],
    [740, 372],
  ],
];

function smooth(points: number[][]) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const [p1, p2] = [points[i], points[i + 1]];
    const p3 = points[i + 2] ?? p2;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function bulbsOf(points: number[][]) {
  const out: number[][] = [];
  points.forEach((p, i) => {
    out.push(p);
    const q = points[i + 1];
    if (q) out.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 14]);
  });
  return out;
}

// Frosted rim: a bumpy ring of snow along the lip.
const RIM = { cx: 444, cy: 96, rx: 312, ry: 86 };
function snowRim() {
  const rand = random(42);
  const outer: number[][] = [];
  const inner: number[][] = [];
  for (let a = 170; a <= 370; a += 6) {
    const t = (a * Math.PI) / 180;
    const fade = Math.min(1, Math.max(0, -Math.sin(t) * 3 + 0.2));
    const bump = (4 + rand() * 10) * fade;
    outer.push([
      RIM.cx + Math.cos(t) * (RIM.rx + bump * 0.5),
      RIM.cy + Math.sin(t) * RIM.ry - bump * 0.8,
    ]);
    inner.push([
      RIM.cx + Math.cos(t) * (RIM.rx - 18 * fade),
      RIM.cy + Math.sin(t) * (RIM.ry - 14 * fade),
    ]);
  }
  return smooth(outer) + "L" + smooth(inner.reverse()).slice(1) + "Z";
}
const SNOW_RIM = snowRim();

const kinds: ((p: { photo: Photo; theme: ThemeId }) => ReactNode)[] = [
  Envelope,
  Letter,
  Card,
];

export function GlassJar({ theme }: { theme: ThemeId }) {
  const letters = pile(theme);
  return (
    <svg
      className="glassJar"
      viewBox="0 0 900 900"
      role="img"
      aria-label="Glass jar filled with letters"
    >
      <defs>
        <clipPath id="gj-inside">
          <path d={BODY_PATH} />
        </clipPath>
        <linearGradient id="gj-paper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdf7ea" />
          <stop offset="1" stopColor="#eadbbd" />
        </linearGradient>
        <linearGradient id="gj-crease" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.14" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="gj-glow" cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" stopColor="#ffd590" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb35a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gj-depth" cx="0.5" cy="0.58" r="0.56">
          <stop offset="0.5" stopColor="#120a06" stopOpacity="0" />
          <stop offset="1" stopColor="#120a06" stopOpacity="0.6" />
        </radialGradient>
        <linearGradient id="gj-fresnel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.36" />
          <stop offset="0.07" stopColor="#dcecff" stopOpacity="0.1" />
          <stop offset="0.2" stopColor="#dcecff" stopOpacity="0.02" />
          <stop offset="0.8" stopColor="#dcecff" stopOpacity="0.02" />
          <stop offset="0.93" stopColor="#dcecff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.32" />
        </linearGradient>
        <clipPath id="gj-below-rim">
          <path
            clipRule="evenodd"
            d={`M0 0H900V900H0ZM${RIM.cx - RIM.rx + 20} ${RIM.cy}a${RIM.rx - 20} ${RIM.ry - 16} 0 1 0 ${(RIM.rx - 20) * 2} 0a${RIM.rx - 20} ${RIM.ry - 16} 0 1 0 ${-(RIM.rx - 20) * 2} 0Z`}
          />
        </clipPath>
        <radialGradient id="gj-bulb">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.22" stopColor="#ffe29a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gj-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d8ea" />
        </linearGradient>
        <linearGradient id="gj-opening" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1522" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ffd9a0" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="gj-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#cfe2ff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.4" />
        </linearGradient>
        <filter id="gj-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="gj-softer" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter id="gj-crisp" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id="gj-lift" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#1a0d05" floodOpacity="0.45" />
        </filter>
      </defs>

      {/* back wall of the glass */}
      <path d={BODY_PATH} fill="#a9c4e0" fillOpacity="0.035" clipPath="url(#gj-below-rim)" />

      <g clipPath="url(#gj-inside)">
        <rect width="900" height="900" fill="url(#gj-glow)" />
        <path
          d="M90 838C220 800 330 822 440 806s220 6 350 32V900H90Z"
          fill="url(#gj-snow)"
        />
        <g filter="url(#gj-lift)">
          {letters.map((l, i) => {
            const Kind = kinds[l.kind];
            return (
              <g
                key={theme + i}
                className="jarLetter"
                transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.turn.toFixed(1)}) scale(${l.scale.toFixed(2)})`}
              >
                <Kind photo={l.photo} theme={theme} />
                {l.shade > 0.03 && (
                  <rect
                    x="-110"
                    y="-110"
                    width="220"
                    height="220"
                    fill="#0b0604"
                    opacity={l.shade.toFixed(2)}
                  />
                )}
              </g>
            );
          })}
        </g>
        {strands.map((s, i) => (
          <g key={i}>
            <path d={smooth(s)} stroke="#4a3a22" strokeOpacity="0.7" strokeWidth="1.6" fill="none" />
            {bulbsOf(s).map(([x, y], j) => (
              <g key={j} className="bulb" style={{ animationDelay: -((i * 7 + j * 3) % 11) * 0.37 + "s" }}>
                <circle cx={x} cy={y} r="24" fill="url(#gj-bulb)" />
                <circle cx={x} cy={y} r="3.4" fill="#fffdf2" />
              </g>
            ))}
          </g>
        ))}
        <rect width="900" height="900" fill="url(#gj-depth)" />
      </g>

      {/* glass: fresnel edges, thickness and reflections */}
      <g clipPath="url(#gj-below-rim)">
        <path d={BODY_PATH} fill="url(#gj-fresnel)" />
        <g clipPath="url(#gj-inside)">
          <path d={BODY_PATH} fill="none" stroke="#cfe4ff" strokeOpacity="0.1" strokeWidth="22" />
        </g>
        <path d={BODY_PATH} fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="2.6" />
      </g>
      <g fill="#fff" stroke="none">
        <path
          d="M92 380C52 470 54 610 112 712l26-12C96 610 92 480 124 392Z"
          opacity="0.5"
          filter="url(#gj-soft)"
        />
        <path d="M150 352c-34 84-36 170-18 254" stroke="#fff" strokeWidth="4.5" fill="none" opacity="0.6" filter="url(#gj-crisp)" />
        <path d="M792 410c24 84 22 180-8 266" stroke="#fff" strokeWidth="11" fill="none" opacity="0.28" filter="url(#gj-soft)" />
        <path d="M170 300c90-40 210-52 310-44" stroke="#fff" strokeWidth="7" fill="none" opacity="0.3" filter="url(#gj-soft)" />
        <rect x="176" y="118" width="14" height="150" opacity="0.26" filter="url(#gj-crisp)" />
        <rect x="694" y="126" width="9" height="140" opacity="0.18" filter="url(#gj-crisp)" />
        <ellipse cx="438" cy="868" rx="160" ry="18" fill="#ffe0a3" opacity="0.5" filter="url(#gj-softer)" />
        <path d="M248 872q190 44 380 0" stroke="#fff" strokeWidth="3" fill="none" opacity="0.45" filter="url(#gj-crisp)" />
        <circle cx="128" cy="470" r="5" opacity="0.85" />
        <circle cx="770" cy="560" r="3" opacity="0.6" />
      </g>

      {/* rim */}
      <ellipse
        cx={RIM.cx}
        cy={RIM.cy}
        rx={RIM.rx - 22}
        ry={RIM.ry - 18}
        fill="url(#gj-opening)"
      />
      <path
        d={`M${RIM.cx - RIM.rx} ${RIM.cy}a${RIM.rx} ${RIM.ry} 0 1 0 ${RIM.rx * 2} 0a${RIM.rx} ${RIM.ry} 0 1 0 ${-RIM.rx * 2} 0ZM${RIM.cx - RIM.rx + 22} ${RIM.cy}a${RIM.rx - 22} ${RIM.ry - 18} 0 1 1 ${(RIM.rx - 22) * 2} 0a${RIM.rx - 22} ${RIM.ry - 18} 0 1 1 ${-(RIM.rx - 22) * 2} 0Z`}
        fill="url(#gj-rim)"
        fillRule="evenodd"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <path
        d={`M${RIM.cx - 250} ${RIM.cy + 74}q250 40 500 0`}
        stroke="#fff"
        strokeWidth="5"
        fill="none"
        opacity="0.55"
        filter="url(#gj-crisp)"
      />
      <path d={SNOW_RIM} fill="url(#gj-snow)" opacity="0.96" />

      <image href="/jar-bow.webp" x="0" y="0" width="900" height="900" />
    </svg>
  );
}
