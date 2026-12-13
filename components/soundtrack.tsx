"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLines, Volume2, VolumeX } from "lucide-react";

import type { Theme } from "@/lib/themes";

type Song = Pick<Theme, "id" | "artist" | "title" | "youtube">;

type Status = "starting" | "playing" | "needs-tap" | "unavailable";

type YTPlayer = {
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getPlayerState(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getVideoData?(): { video_id?: string };
};
type YTEvent = { data: number; target: YTPlayer };
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      width?: number;
      height?: number;
      playerVars?: Record<string, string | number>;
      events?: Record<string, (e: YTEvent) => void>;
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApi: Promise<YTNamespace> | null = null;
function loadYouTube() {
  if (youtubeApi) return youtubeApi;
  youtubeApi = new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      youtubeApi = null;
      reject(new Error("YouTube unavailable"));
    };
    document.head.appendChild(script);
  });
  return youtubeApi;
}

// Optional: drop an MP3 at public/music/<id>.mp3 (sleep.mp3, pilots.mp3,
// tate.mp3) and it is used instead of YouTube. Local files autoplay more
// reliably, especially on iPhones.
const localFiles = new Map<string, Promise<boolean>>();
function hasLocalFile(id: string) {
  let known = localFiles.get(id);
  if (!known) {
    known = fetch("/music/" + id + ".mp3", { method: "HEAD" })
      .then(
        (r) =>
          r.ok && (r.headers.get("content-type") || "").startsWith("audio"),
      )
      .catch(() => false);
    localFiles.set(id, known);
  }
  return known;
}

const PLAYING = 1,
  ENDED = 0,
  BUFFERING = 3;

export function Soundtrack({
  song,
  hold,
  onMute,
}: {
  song: Song;
  hold: boolean;
  onMute?: (muted: boolean) => void;
}) {
  const [muted, setMuted] = useState(false);
  // Status is kept per song, so a new song starts as "starting" by itself.
  const [state, setState] = useState<{ id: string; status: Status }>({
    id: song.id,
    status: "starting",
  });
  const status = state.id === song.id ? state.status : "starting";
  const host = useRef<HTMLDivElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const ytReady = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const source = useRef<"local" | "youtube" | null>(null);
  const songRef = useRef(song);
  // Which upload of the current song is playing (index into song.youtube).
  const attempt = useRef({ id: song.id, index: 0 });
  const videoFor = useCallback(() => {
    const s = songRef.current;
    if (attempt.current.id !== s.id) attempt.current = { id: s.id, index: 0 };
    return s.youtube[attempt.current.index] ?? s.youtube[0];
  }, []);
  const mutedRef = useRef(muted);
  const holdRef = useRef(hold);
  const statusRef = useRef(status);
  const check = useRef(0);
  const setStatus = useCallback(
    (next: Status) => setState({ id: songRef.current.id, status: next }),
    [],
  );
  useEffect(() => {
    songRef.current = song;
    statusRef.current = status;
  });

  /** YouTube refused this upload: try the song's next one, if any. */
  const nextUpload = useCallback(
    (player: YTPlayer) => {
      const s = songRef.current;
      if (attempt.current.id !== s.id) attempt.current = { id: s.id, index: 0 };
      if (attempt.current.index + 1 >= s.youtube.length) {
        setStatus("unavailable");
        return;
      }
      attempt.current.index += 1;
      player.loadVideoById(s.youtube[attempt.current.index]);
    },
    [setStatus],
  );

  // Brings whichever player is active in line with the mute and hold state.
  const apply = useCallback(() => {
    const quiet = mutedRef.current,
      paused = holdRef.current;
    window.clearTimeout(check.current);
    if (source.current === "local" && audio.current) {
      const a = audio.current;
      a.muted = quiet;
      if (paused) return a.pause();
      a.play()
        .then(() => setStatus("playing"))
        .catch(() => {
          // Sound was blocked: start silently, sound comes on at the first tap.
          a.muted = true;
          a.play().catch(() => {});
          setStatus("needs-tap");
        });
      return;
    }
    if (source.current !== "youtube" || !yt.current || !ytReady.current)
      return;
    const p = yt.current;
    if (paused) return p.pauseVideo();
    if (quiet) p.mute();
    else p.unMute();
    p.setVolume(80);
    p.playVideo();
    check.current = window.setTimeout(() => {
      const state = p.getPlayerState();
      if (state === BUFFERING) return;
      if (state !== PLAYING && !mutedRef.current) {
        // Browsers allow silent autoplay only; sound starts at the first tap.
        p.mute();
        p.playVideo();
        setStatus("needs-tap");
      } else if (state === PLAYING) {
        setStatus(
          p.isMuted() && !mutedRef.current ? "needs-tap" : "playing",
        );
      }
    }, 1500);
  }, [setStatus]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("muted") === "on";
      mutedRef.current = saved;
      // Read after hydration: the server can't see localStorage.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMuted(saved);
    } catch {}
    function gesture() {
      if (statusRef.current === "needs-tap" || statusRef.current === "starting")
        apply();
    }
    window.addEventListener("pointerdown", gesture, true);
    window.addEventListener("keydown", gesture, true);
    return () => {
      window.removeEventListener("pointerdown", gesture, true);
      window.removeEventListener("keydown", gesture, true);
      window.clearTimeout(check.current);
      audio.current?.pause();
    };
  }, [apply]);

  useEffect(() => {
    mutedRef.current = muted;
    onMute?.(muted);
    try {
      localStorage.setItem("muted", muted ? "on" : "off");
    } catch {}
    apply();
  }, [muted, apply, onMute]);

  useEffect(() => {
    holdRef.current = hold;
    apply();
  }, [hold, apply]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (await hasLocalFile(song.id)) {
        if (cancelled) return;
        yt.current?.pauseVideo();
        source.current = "local";
        const a = audio.current ?? (audio.current = new Audio());
        a.loop = true;
        a.src = "/music/" + song.id + ".mp3";
        apply();
        return;
      }
      if (cancelled) return;
      audio.current?.pause();
      source.current = "youtube";
      try {
        songRef.current = song;
        attempt.current = { id: song.id, index: 0 };
        const YT = await loadYouTube();
        if (cancelled) return;
        if (yt.current) {
          if (ytReady.current) {
            yt.current.loadVideoById(videoFor());
            apply();
          }
          return;
        }
        const el = document.createElement("div");
        host.current?.appendChild(el);
        yt.current = new YT.Player(el, {
          videoId: videoFor(),
          width: 200,
          height: 113,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            playsinline: 1,
            rel: 0,
            iv_load_policy: 3,
            origin: location.origin,
          },
          events: {
            onReady: (e) => {
              ytReady.current = true;
              const want = videoFor();
              if (e.target.getVideoData?.()?.video_id !== want)
                e.target.loadVideoById(want);
              if (source.current === "youtube") apply();
              else e.target.pauseVideo();
            },
            onStateChange: (e) => {
              if (source.current !== "youtube") return e.target.pauseVideo();
              if (e.data === ENDED) {
                e.target.seekTo(0, true);
                e.target.playVideo();
              } else if (e.data === PLAYING) {
                if (holdRef.current) return e.target.pauseVideo();
                setStatus(
                  e.target.isMuted() && !mutedRef.current
                    ? "needs-tap"
                    : "playing",
                );
              }
            },
            // 2 bad id, 5 can't play in this browser, 100 removed,
            // 101/150 the uploader blocks other sites: try the next upload.
            onError: (e) => nextUpload(e.target),
          },
        });
      } catch {
        if (!cancelled) setStatus("unavailable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [song, apply, setStatus, videoFor, nextUpload]);

  const note = muted
    ? "Muted · " + song.artist
    : status === "needs-tap"
      ? "Tap anywhere for sound"
      : status === "unavailable"
        ? song.artist + " · can’t play here"
        : song.artist;

  return (
    <div className="music">
      <div ref={host} className="hiddenPlayer" aria-hidden="true" />
      <button
        className="now glass"
        aria-pressed={muted}
        aria-label={(muted ? "Unmute " : "Mute ") + song.title}
        title={muted ? "Unmute music" : "Mute music"}
        onClick={() => setMuted(!muted)}
      >
        <span className="disc">
          {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
        </span>
        <span className="song">
          <b>{song.title}</b>
          <span>{note}</span>
        </span>
        <AudioLines
          className={
            "wave" + (status === "playing" && !muted && !hold ? " live" : "")
          }
          size={24}
          strokeWidth={1.5}
        />
      </button>
    </div>
  );
}
