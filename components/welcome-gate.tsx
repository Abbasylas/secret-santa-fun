"use client";

import { preloadSurprises } from "@/lib/surprise-images";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Gift, KeyRound, Sparkles } from "lucide-react";

export type Me = {
  name: string;
  code: string;
  note?: string;
  admin?: boolean;
};

const KEY = "secret-code";

async function login(code: string): Promise<Me | string> {
  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = (await res.json()) as {
      name?: string;
      note?: string;
      admin?: boolean;
      error?: string;
    };
    if (!res.ok || !body.name) return body.error ?? "That code didn’t work.";
    return { name: body.name, note: body.note || "", admin: !!body.admin, code };
  } catch {
    return "Can’t reach the jar. Check the connection and try again.";
  }
}

/** Keeps this tab signed in under a new code (after the admin changes it). */
export function rememberCode(code: string) {
  try {
    sessionStorage.setItem(KEY, code);
  } catch {}
}

export function forgetCode() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

/** Full-screen code entry, then a greeting, then the site. */
export function WelcomeGate({ onEnter }: { onEnter: (me: Me) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [hello, setHello] = useState<Me | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef(0);

  // Coming back in the same tab: skip straight in.
  useEffect(() => {
    let saved = "";
    try {
      saved = sessionStorage.getItem(KEY) ?? "";
    } catch {}
    if (!saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRestoring(false);
      return;
    }
    void login(saved).then((me) => {
      if (typeof me === "object") onEnter(me);
      else {
        forgetCode();
        setRestoring(false);
      }
    });
    return () => window.clearTimeout(timer.current);
  }, [onEnter]);

  useEffect(() => {
    if (!restoring && !hello) input.current?.focus();
  }, [restoring, hello]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      setError("Type the code you were given.");
      return;
    }
    setBusy(true);
    setError("");
    const me = await login(code.trim());
    setBusy(false);
    if (typeof me === "string") {
      setError(me);
      return;
    }
    try {
      sessionStorage.setItem(KEY, me.code);
    } catch {}
    setHello(me);
    preloadSurprises();
    timer.current = window.setTimeout(
      () => onEnter(me),
      me.note ? 9000 : 4500,
    );
  }

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      {hello ? (
        <section className="gateCard greeting" key="hello">
          <Sparkles className="gilded" size={30} />
          <p className="eyebrow">Merry Christmas</p>
          <h2 id="gate-title">
            Welcome, <em>{hello.name}</em>!
          </h2>
          {hello.note ? (
            <p className="note">“{hello.note}”</p>
          ) : (
            <p>
              Your jar is ready. Pull a letter to find out who you’re gifting
              this year, and keep it secret!
            </p>
          )}
          <button
            className="primary"
            autoFocus
            onClick={() => {
              window.clearTimeout(timer.current);
              onEnter(hello);
            }}
          >
            <Gift size={21} strokeWidth={1.8} /> Let’s go
          </button>
        </section>
      ) : (
        <section className="gateCard" key="code">
          <h2 id="gate-title">
            Secret <em>Santa</em>
          </h2>
          <p>{restoring ? "Opening the jar…" : "Enter the secret code you were given."}</p>
          {!restoring && (
            <form onSubmit={submit} autoComplete="off">
              <label>
                <KeyRound size={20} />
                <input
                  ref={input}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setError("");
                  }}
                  placeholder="Your code"
                  aria-label="Your secret code"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={32}
                  disabled={busy}
                />
              </label>
              <button className="primary" type="submit" disabled={busy}>
                {busy ? "Checking…" : "Enter"}
              </button>
              <div className="status" aria-live="polite">
                {error}
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
