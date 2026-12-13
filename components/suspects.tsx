"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import type { Me } from "@/components/welcome-gate";

type Board = { event: string; rows: { name: string; guess: string | null }[] };

async function call(me?: Me, guess?: string): Promise<Board | string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch("/api/guesses", {
      method: me ? "POST" : "GET",
      headers: me ? { "Content-Type": "application/json" } : undefined,
      body: me ? JSON.stringify({ code: me.code, guess }) : undefined,
      signal: stop.signal,
      cache: "no-store",
    });
    const body = (await res.json().catch(() => ({}))) as Board & {
      error?: string;
    };
    if (!res.ok) return body.error ?? "That didn’t work. Please try again.";
    return body;
  } catch {
    return "Can’t reach the jar. Check the connection and try again.";
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Everyone guesses who their Secret Santa is, can change their mind any time,
 * and the whole board is shown to everyone.
 */
export function Suspects({ me }: { me: Me }) {
  const [board, setBoard] = useState<Board | null>(null);
  /** What the person picked in the list; until they pick, their saved guess. */
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(true);

  const mine = board?.rows.find((r) => r.name === me.name)?.guess ?? "";
  const pick = picked ?? mine;

  useEffect(() => {
    let alive = true;
    const load = () =>
      call().then((r) => {
        if (!alive) return;
        setBusy(false);
        if (typeof r === "string") return setNote({ ok: false, text: r });
        setBoard(r);
      });
    void load();
    // Pick up other people's changes while the page is open.
    const tick = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => {
      alive = false;
      clearInterval(tick);
    };
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote(null);
    const r = await call(me, pick);
    setBusy(false);
    if (typeof r === "string") return setNote({ ok: false, text: r });
    setBoard(r);
    setPicked(null);
    setNote({
      ok: true,
      text: pick
        ? `Saved ✓ You suspect ${pick}. You can change it any time.`
        : "Your guess was cleared.",
    });
  }

  const others = board?.rows.filter((r) => r.name !== me.name) ?? [];
  return (
    <div className="admin caught">
      <Search className="gilded" />
      <h2 id="panel-heading">Were the suspects caught?</h2>

      <form className="add" onSubmit={save} autoComplete="off">
        <h3>Who do you think your Secret Santa is?</h3>
        <select
          value={pick}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Who do you think your Secret Santa is?"
          disabled={busy || !board}
        >
          <option value="">No idea yet</option>
          {others.map((r) => (
            <option key={r.name} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
        <button type="submit" disabled={busy || !board}>
          {busy && board ? "Saving…" : "Lock in my guess"}
        </button>
        {note && (
          <p
            className={"rowNote " + (note.ok ? "ok" : "bad")}
            role={note.ok ? "status" : "alert"}
          >
            {note.text}
          </p>
        )}
        <p className="private">
          Everyone can see these guesses. Change yours whenever you like.
        </p>
      </form>

      <section className="theirs">
        <h3>The suspects</h3>
        {!board ? (
          <p>{busy ? "Loading…" : ""}</p>
        ) : (
          <div className="board">
            {board.rows.map((r) => (
              <div
                key={r.name}
                className={"row" + (r.name === me.name ? " you" : "")}
              >
                <b dir="auto">{r.name}</b>
                <span>thinks it’s</span>
                <em dir="auto" className={r.guess ? "" : "none"}>
                  {r.guess ?? "no idea yet"}
                </em>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
