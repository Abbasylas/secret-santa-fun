import type { ThemeId } from "@/lib/themes";

export type ArtPiece = {
  /** Path under /public */
  src: string;
  /** Width divided by height */
  ratio: number;
  /** Show on a little paper card (for pictures with their own background) */
  card?: boolean;
  /** Where it appears: around the page, inside the jar, or both */
  on: "page" | "jar" | "both";
};

/*
 * Logos and masks for each artist, in /public/logos/<artist>/.
 * To add one, put the image in that folder and list it here.
 */
export const artistArt: Record<ThemeId, ArtPiece[]> = {
  sleep: [
    { src: "/logos/sleep/sleep-token-logo-gold.webp", ratio: 640 / 522, on: "page" },
    { src: "/logos/sleep/sleep-token-logo-red.webp", ratio: 640 / 522, on: "jar" },
    { src: "/logos/sleep/vessel-mask.webp", ratio: 331 / 448, on: "both" },
  ],
  pilots: [
    { src: "/logos/pilots/top-logo.webp", ratio: 1, on: "both" },
    { src: "/logos/pilots/trench-cover.webp", ratio: 1, card: true, on: "both" },
  ],
  tate: [
    { src: "/logos/tate/tate-logo-white.webp", ratio: 550 / 199, on: "page" },
    { src: "/logos/tate/tate-logo-pink.webp", ratio: 550 / 199, on: "jar" },
  ],
};

export function artFor(theme: ThemeId, place: "page" | "jar") {
  return artistArt[theme].filter((a) => a.on === place || a.on === "both");
}
