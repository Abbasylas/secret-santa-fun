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
  try {
    const res = await fetch("/api/wishes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: me.code, text, delete: remove || undefined }),
    });
    const body = (await res.json()) as Wishes & { error?: string };
    if (!res.ok) return body.error ?? "That didn’t work.";
    return body;
  } catch {
    return "Can’t reach the jar. Check the connection and try again.";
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

  async function save(e: FormEvent) {
    e.preventDefault();
    primeScream(); // sound has to be unlocked during the tap
    setBusy(true);
    setNote(null);
    const r = await call(me, text);
    setBusy(false);
    if (typeof r === "string") return setNote({ ok: false, text: r });
    setData(r);
    setText(r.mine);
    setNote({ ok: true, text: "Saved ✓ Your Secret Santa can see this." });
    void surprise();
  }

  async function remove() {
    if (!window.confirm("Delete your wish list?")) return;
    primeScream();
    setBusy(true);
    setNote(null);
    const r = await call(me, undefined, true);
    setBusy(false);
    if (typeof r === "string") return setNote({ ok: false, text: r });
    setData(r);
    setText(r.mine);
    setNote({ ok: true, text: "Deleted. You can write a new list any time." });
    void surprise();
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
          <button type="submit" disabled={busy || !text.trim()}>
            Save my list
          </button>
          {data?.mine && (
            <button
              type="button"
              className="delete"
              onClick={remove}
              disabled={busy}
            >
              <Trash2 size={16} /> Delete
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
