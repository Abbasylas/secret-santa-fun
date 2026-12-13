"use client";

import { useEffect, useRef, useState } from "react";
import { SCARE_DATA_URL } from "@/lib/scare-image";

/*
 * A jumpscare: a face fills the screen with a sudden hit, a slow distorted
 * laugh and a shriek. Browsers only allow sound that starts from a tap, so
 * primeScream() is called right when a button is tapped, and the sound plays
 * from that same audio context when the face appears.
 */
let ctx: AudioContext | null = null;

export function primeScream() {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx ??= new AC();
    void ctx.resume();
  } catch {}
}

function distortion(a: AudioContext, amount: number) {
  const shaper = a.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / curve.length) * 2 - 1;
    curve[i] = Math.tanh(x * amount);
  }
  shaper.curve = curve;
  return shaper;
}

function noiseBuffer(a: AudioContext, seconds: number) {
  const buffer = a.createBuffer(1, a.sampleRate * seconds, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function scream() {
  const a = ctx;
  if (!a) return;
  const t = a.currentTime;
  const out = a.createGain();
  out.gain.value = 0.9;
  // A little echo, like a laugh in an empty hallway
  const echo = a.createDelay();
  echo.delayTime.value = 0.23;
  const feedback = a.createGain();
  feedback.gain.value = 0.35;
  out.connect(a.destination);
  out.connect(echo).connect(feedback).connect(echo);
  echo.connect(a.destination);

  // 1. The hit: a deep boom with a burst of static
  const boom = a.createOscillator();
  boom.type = "sine";
  boom.frequency.setValueAtTime(120, t);
  boom.frequency.exponentialRampToValueAtTime(32, t + 0.6);
  const boomGain = a.createGain();
  boomGain.gain.setValueAtTime(1, t);
  boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
  boom.connect(boomGain).connect(out);
  boom.start(t);
  boom.stop(t + 0.75);
  const hiss = a.createBufferSource();
  hiss.buffer = noiseBuffer(a, 0.5);
  const hissGain = a.createGain();
  hissGain.gain.setValueAtTime(0.7, t);
  hissGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  hiss.connect(hissGain).connect(out);
  hiss.start(t);

  // 2. The laugh: "ha… ha… ha…", deep, slowing down, voiced through
  // two vowel resonances and roughened.
  const voice = a.createOscillator();
  voice.type = "sawtooth";
  const throat = a.createGain();
  throat.gain.value = 0;
  const f1 = a.createBiquadFilter();
  f1.type = "bandpass";
  f1.frequency.value = 750;
  f1.Q.value = 5;
  const f2 = a.createBiquadFilter();
  f2.type = "bandpass";
  f2.frequency.value = 1150;
  f2.Q.value = 6;
  const rough = distortion(a, 3);
  const laughOut = a.createGain();
  laughOut.gain.value = 1.6;
  voice.connect(throat);
  throat.connect(f1).connect(rough);
  throat.connect(f2).connect(rough);
  rough.connect(laughOut).connect(out);
  const shake = a.createOscillator();
  const shakeDepth = a.createGain();
  shake.frequency.value = 7;
  shakeDepth.gain.value = 6;
  shake.connect(shakeDepth).connect(voice.frequency);

  let at = t + 0.35;
  let gap = 0.2;
  for (let i = 0; i < 9; i++) {
    const pitch = 170 - i * 9;
    voice.frequency.setValueAtTime(pitch * 1.15, at);
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.8, at + gap * 0.8);
    throat.gain.setValueAtTime(0.0001, at);
    throat.gain.exponentialRampToValueAtTime(0.9, at + 0.025);
    throat.gain.exponentialRampToValueAtTime(0.0001, at + gap * 0.75);
    at += gap;
    gap *= 1.09;
  }
  voice.start(t);
  shake.start(t);
  voice.stop(at + 0.2);
  shake.stop(at + 0.2);

  // 3. The shriek at the end
  const shriekAt = at - 0.1;
  const shriekGain = a.createGain();
  shriekGain.gain.setValueAtTime(0.0001, shriekAt);
  shriekGain.gain.exponentialRampToValueAtTime(0.35, shriekAt + 0.05);
  shriekGain.gain.exponentialRampToValueAtTime(0.0001, shriekAt + 1.1);
  const harsh = distortion(a, 8);
  harsh.connect(shriekGain).connect(out);
  for (const [from, to] of [
    [1300, 500],
    [1360, 470],
  ]) {
    const o = a.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(from, shriekAt);
    o.frequency.exponentialRampToValueAtTime(to, shriekAt + 1.1);
    const g = a.createGain();
    g.gain.value = 0.4;
    o.connect(g).connect(harsh);
    o.start(shriekAt);
    o.stop(shriekAt + 1.15);
  }
}

/** How long the face stays before closing by itself. */
const SHOW_MS = 4200;

export function Jumpscare({
  caption,
  onDone,
}: {
  caption: string;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  /** The picture is on screen: only then the scream starts and the clock runs. */
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    // A modal dialog sits above everything, including the wish list panel.
    try {
      if (!dialog?.open) dialog?.showModal();
    } catch {
      dialog?.setAttribute("open", "");
    }
    return () => dialog?.close();
  }, []);
  useEffect(() => {
    if (!shown) return;
    try {
      scream();
    } catch {} // no sound is better than a broken page
    try {
      navigator.vibrate?.([400, 80, 400]);
    } catch {}
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown, onDone]);

  return (
    <dialog
      ref={ref}
      className={"jumpscare" + (shown ? " shown" : "")}
      aria-label={caption}
      onCancel={(e) => {
        e.preventDefault();
        onDone();
      }}
      onClick={onDone}
    >
      <img
        src={SCARE_DATA_URL}
        alt=""
        decoding="sync"
        ref={(img) => {
          if (img?.complete) setShown(true);
        }}
        onLoad={() => setShown(true)}
      />
      <p>{caption}</p>
    </dialog>
  );
}
