"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Gift, Trash2 } from "lucide-react";
import type { Me } from "@/components/welcome-gate";
import { budget } from "@/lib/budget";
import { Jumpscare, primeScream } from "@/components/jumpscare";
import {
  GREED_SRC,
  preloadSurprises,
  whenReady,
} from "@/lib/surprise-images";

/** Same limit as the server (app/api/wishes/route.ts). */
const LIMIT = 5000;

type Wishes = {
  mine: string;
  /** The one person this user buys for, once they've drawn. */
  recipient: { name: string; text: string } | null;
};

async function call(
  me: Me,
  text?: string,
  remove = false,
): Promise<Wishes | string> {
  // Give up after 15 seconds so the buttons never stay stuck.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch("/api/wishes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: me.code, text, delete: remove || undefined }),
      signal: stop.signal,
      cache: "no-store",
    });
    const body = (await res.json().catch(() => ({}))) as Wishes & {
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
 * Each person writes their wish list in their own words, and sees only the
 * list of the person they drew.
 */
export function WishList({ me }: { me: Me }) {
  const [text, setText] = useState("");
  const [data, setData] = useState<Wishes | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** The "greed" pop-up shown after a list is saved. */
  const [judged, setJudged] = useState(false);
  /** Or, half the time, the jumpscare. */
  const [scared, setScared] = useState(false);
  const afterScare = useCallback(() => setScared(false), []);
  /** After a save or delete: a 50/50 chance of either surprise. */
  async function surprise() {
    const scare = Math.random() < 0.5;
    // The jumpscare picture is built in; the photo is preloaded at login.
    if (!scare) await whenReady(GREED_SRC);
    (scare ? setScared : setJudged)(true);
  }

  useEffect(() => {
    preloadSurprises();
    void call(me).then((r) => {
      setBusy(false);
      if (typeof r === "string") return setNote({ ok: false, text: r });
      setData(r);
      setText(r.mine);
    });
  }, [me]);

  /** Saves (text) or deletes (null) the list, always ending with a message. */
  async function send(next: string | null) {
    setConfirmDelete(false);
    try {
      primeScream(); // sound has to be unlocked during the tap
    } catch {}
    setBusy(true);
    setNote(null);
    try {
      const r =
        next === null ? await call(me, undefined, true) : await call(me, next);
      if (typeof r === "string") return setNote({ ok: false, text: r });
      setData(r);
      setText(r.mine);
      setNote({
        ok: true,
        text:
          next === null
            ? "Deleted. You can write a new list any time."
            : "Saved ✓ Your Secret Santa can see this.",
      });
      try {
        await surprise();
      } catch {}
    } catch (error) {
      setNote({
        ok: false,
        text: "Something went wrong: " + String(error) + ". Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!text.trim())
      return setNote({ ok: false, text: "Write your wish list first." });
    void send(text);
  }

  /** Delete asks first, in the page itself (some browsers block pop-ups). */
  function remove() {
    if (busy) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setNote({ ok: false, text: "Tap “Yes, delete” to delete your list." });
      return;
    }
    void send(null);
  }

  const theirs = data?.recipient;
  return (
    <div className="admin wishlist">
      {scared && (
        <Jumpscare
          caption="how many more times are you going to change your mind."
          onDone={afterScare}
        />
      )}
      {judged && (
        <button
          type="button"
          className="greed"
          aria-label="Close"
          onClick={() => setJudged(false)}
        >
          <figure>
            <img src={GREED_SRC} alt="Disgusted face" />
            <figcaption>disgusted by your greed</figcaption>
          </figure>
          <span>tap to close</span>
        </button>
      )}
      <Gift className="gilded" />
      <h2 id="panel-heading">Wish lists</h2>

      <form className="add" onSubmit={save} autoComplete="off">
        <h3>Your wish list</h3>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What would you love to get? Gift ideas, sizes, favourite colours, things you definitely don’t want… write as much as you like."
          aria-label="Your wish list"
          maxLength={LIMIT}
          rows={7}
          disabled={busy}
          dir="auto"
        />
        <span className="count">
          {text.length} / {LIMIT}
        </span>
        <div className="actions">
          <button type="submit" disabled={busy}>
            {busy && data ? "Saving…" : "Save my list"}
          </button>
          {data?.mine && (
            <button
              type="button"
              className="delete"
              onClick={remove}
              disabled={busy}
            >
              <Trash2 size={16} /> {confirmDelete ? "Yes, delete" : "Delete"}
            </button>
          )}
        </div>
        {note && (
          <p
            className={"rowNote " + (note.ok ? "ok" : "bad")}
            role={note.ok ? "status" : "alert"}
          >
            {note.text}
          </p>
        )}
        <p className="private">
          Only the person who draws you can see this list. You can change it any
          time.
        </p>
      </form>

      <p className="budget">{budget.note}</p>

      <section className="theirs">
        {!data ? (
          <p>{busy ? "Loading…" : ""}</p>
        ) : !theirs ? (
          <p>Draw a name first to see your person’s wish list.</p>
        ) : (
          <>
            <h3 dir="auto">{theirs.name}’s wish list</h3>
            {theirs.text ? (
              <p className="wishText" dir="auto">
                {theirs.text}
              </p>
            ) : (
              <p dir="auto">{theirs.name} hasn’t written anything yet.</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
