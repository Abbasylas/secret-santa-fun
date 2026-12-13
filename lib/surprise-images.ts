/*
 * Pictures shown after saving a wish list. They're fetched and decoded as
 * soon as someone logs in, so they appear instantly. Their names carry a
 * version: when a picture changes, save it under a new name (…-v2.webp) and
 * update it here, so browsers that cached the old one pick up the new one.
 */
/** The jumpscare picture itself is built into the page: lib/scare-image.ts */
export const GREED_SRC = "/greed-v1.webp";

const ready = new Map<string, Promise<void>>();
const kept: HTMLImageElement[] = [];

/** Starts loading a picture (once) and resolves when it can be shown. */
export function preload(src: string): Promise<void> {
  let p = ready.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    kept.push(img); // keep the decoded picture in memory
    p = img.decode().catch(() => undefined);
    ready.set(src, p);
  }
  return p;
}

export function preloadSurprises() {
  void preload(GREED_SRC);
}

/** Waits until the picture is ready, but never longer than maxMs. */
export function whenReady(src: string, maxMs = 1500) {
  return Promise.race([
    preload(src),
    new Promise<void>((r) => setTimeout(r, maxMs)),
  ]);
}
