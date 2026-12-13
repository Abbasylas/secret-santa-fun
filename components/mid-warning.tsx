"use client";

import { useEffect, useRef } from "react";
import { TriangleAlert } from "lucide-react";

export const WARNING_TEXT =
  "WARNING: for the safety of your eyes we warn you that you are going to listen to MID music while picking your person and don’t want you to die";

const SPOKEN =
  "Warning! Warning! For the safety of your eyes, we warn you that you are going to listen to mid music while picking your person, and we don't want you to die.";

let context: AudioContext | null = null;
let timers: number[] = [];
let alive = false;

function buzz(at: number, length = 0.5) {
  if (!context) return;
  const t = context.currentTime + at;
  const out = context.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
  out.gain.setValueAtTime(0.22, t + length - 0.05);
  out.gain.exponentialRampToValueAtTime(0.0001, t + length);
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1400;
  tone.connect(out).connect(context.destination);
  for (const f of [118, 123, 236]) {
    const osc = context.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = f;
    osc.connect(tone);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }
}

function say(text: string, then?: () => void) {
  if (!("speechSynthesis" in window)) return then?.();
  const line = new SpeechSynthesisUtterance(text);
  line.rate = 0.95;
  line.pitch = 0.45;
  line.volume = 1;
  line.lang = "en-US";
  line.onend = () => then?.();
  speechSynthesis.speak(line);
}

/** Call straight from the click, so browsers let the sound through. */
export function startAlarm() {
  stopAlarm();
  alive = true;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    context = context ?? new Ctx();
    void context.resume();
    [0, 0.7, 1.4].forEach((at) => buzz(at, 0.5));
  } catch {}
  try {
    // An empty line inside the tap unlocks speech on iPhones.
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    timers.push(
      window.setTimeout(
        () =>
          say(SPOKEN, () => {
            if (alive) {
              buzz(0.1, 0.35);
              buzz(0.55, 0.9);
            }
          }),
        2100,
      ),
    );
  } catch {}
}

export function stopAlarm() {
  alive = false;
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
  try {
    speechSynthesis.cancel();
  } catch {}
  if (context) {
    void context.close().catch(() => {});
    context = null;
  }
}

export function MidWarning({ onClose }: { onClose: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      stopAlarm();
    };
  }, [onClose]);
  return (
    <div
      className="midWarning"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mid-title"
      aria-describedby="mid-text"
    >
      <div className="hazard" aria-hidden="true" />
      <section>
        <h2 id="mid-title">
          <TriangleAlert size={34} strokeWidth={2.4} />
          WARNING
          <TriangleAlert size={34} strokeWidth={2.4} />
        </h2>
        <img
          src="/mid-warning.webp"
          alt="Twenty One Pilots accepting a Grammy in their underwear"
        />
        <p id="mid-text">{WARNING_TEXT}</p>
        <button ref={button} className="primary" onClick={onClose}>
          I accept the risk
        </button>
      </section>
    </div>
  );
}
