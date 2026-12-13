"use client";

import { useEffect, useRef } from "react";

/*
 * A jumpscare: a full-screen face that lunges at the viewer with a scream.
 * Browsers only allow sound that starts from a tap, so primeScream() is
 * called right when the Save button is tapped, and the scream plays from
 * that same audio context when the face appears.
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

function scream() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.9, t + 0.02);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / curve.length) * 2 - 1;
    curve[i] = Math.tanh(x * 6);
  }
  shaper.curve = curve;
  shaper.connect(out).connect(ctx.destination);

  // Shrieking voices sliding down
  for (const [from, to, type] of [
    [1400, 260, "sawtooth"],
    [1460, 240, "sawtooth"],
    [700, 90, "square"],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + 1.5);
    const wobble = ctx.createOscillator();
    const depth = ctx.createGain();
    wobble.frequency.value = 23;
    depth.gain.value = from * 0.04;
    wobble.connect(depth).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.25;
    o.connect(g).connect(shaper);
    o.start(t);
    wobble.start(t);
    o.stop(t + 1.6);
    wobble.stop(t + 1.6);
  }

  // A burst of static
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1800;
  band.Q.value = 0.7;
  const ng = ctx.createGain();
  ng.gain.value = 0.5;
  noise.connect(band).connect(ng).connect(out);
  noise.start(t);
}

export function Jumpscare({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    // A modal dialog sits above everything, including the wish list panel.
    dialog?.showModal();
    scream();
    try {
      navigator.vibrate?.([400, 80, 400]);
    } catch {}
    const timer = setTimeout(onDone, 2200);
    return () => {
      clearTimeout(timer);
      dialog?.close();
    };
  }, [onDone]);

  return (
    <dialog
      ref={ref}
      className="jumpscare"
      aria-label="Boo"
      onCancel={(e) => {
        e.preventDefault();
        onDone();
      }}
      onClick={onDone}
    >
      <svg viewBox="0 0 200 260" aria-hidden="true">
        <defs>
          <radialGradient id="skin" cx="50%" cy="38%" r="65%">
            <stop offset="0" stopColor="#e9e4d8" />
            <stop offset="0.6" stopColor="#a9a293" />
            <stop offset="1" stopColor="#2b2622" />
          </radialGradient>
          <radialGradient id="pupil" r="50%">
            <stop offset="0" stopColor="#fff2c0" />
            <stop offset="0.35" stopColor="#ff2a1a" />
            <stop offset="1" stopColor="#ff2a1a00" />
          </radialGradient>
          <filter id="rough">
            <feTurbulence baseFrequency="0.9" numOctaves="2" seed="7" />
            <feColorMatrix
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.1"
            />
            <feComposite in2="SourceGraphic" operator="in" />
            <feBlend in="SourceGraphic" mode="multiply" />
          </filter>
        </defs>
        {/* Head */}
        <path
          d="M100 6C46 6 22 58 26 118c3 48 20 92 44 118 12 13 48 13 60 0 24-26 41-70 44-118C178 58 154 6 100 6Z"
          fill="url(#skin)"
          filter="url(#rough)"
        />
        {/* Cracks */}
        <path
          d="M70 20l8 22-6 14 10 16M140 28l-10 18 8 10-6 20M100 8l-3 20 5 8"
          stroke="#3a1410"
          strokeWidth="1.4"
          fill="none"
          opacity="0.75"
        />
        {/* Hollow eyes */}
        <ellipse cx="68" cy="104" rx="25" ry="32" fill="#050303" />
        <ellipse cx="132" cy="104" rx="25" ry="32" fill="#050303" />
        <circle className="pupil" cx="70" cy="108" r="9" fill="url(#pupil)" />
        <circle className="pupil" cx="130" cy="108" r="9" fill="url(#pupil)" />
        {/* Bleeding */}
        <path
          d="M58 134c-2 18 4 30 1 46 4-10 6-22 5-40M140 134c3 22-3 34 2 54 3-14 4-30 2-50"
          fill="#7a0b06"
        />
        {/* Gaping mouth */}
        <path
          d="M74 170c4-14 48-14 52 0 6 22-4 62-26 66-22-4-32-44-26-66Z"
          fill="#050303"
        />
        <path
          d="M78 172l6 12 5-13 6 14 5-15 5 15 6-14 5 13 6-12M80 224l6-12 6 14 8-16 8 16 6-14 6 12"
          fill="none"
          stroke="#d9d2bf"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <p>I SEE WHAT YOU WANT</p>
    </dialog>
  );
}
