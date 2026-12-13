"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Gift } from "lucide-react";
import type { Me } from "@/components/welcome-gate";
import { budget } from "@/lib/budget";

type Wishes = {
  mine: string[];
  /** The one person this user buys for, once they've drawn. */
  recipient: { name: string; gifts: string[] } | null;
};

async function call(me: Me, gifts?: string[]): Promise<Wishes | string> {
  try {
    const res = await fetch("/api/wishes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: me.code, gifts }),
    });
    const body = (await res.json()) as Wishes & { error?: string };
    if (!res.ok) return body.error ?? "That didn’t work.";
    return body;
  } catch {
    return "Can’t reach the jar. Check the connection and try again.";
  }
}

const blank = ["", "", ""];

/**
 * Each person writes up to 3 gift ideas, and sees only the ideas of the
 * person they drew.
 */
export function WishList({ me }: { me: Me }) {
  const [gifts, setGifts] = useState(blank);
  const [data, setData] = useState<Wishes | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(true);
  /** The "greed" pop-up shown after a list is saved. */
  const [judged, setJudged] = useState(false);

  useEffect(() => {
    void call(me).then((r) => {
      setBusy(false);
      if (typeof r === "string") return setNote({ ok: false, text: r });
      setData(r);
      setGifts(blank.map((_, i) => r.mine[i] ?? ""));
    });
  }, [me]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    const r = await call(me, gifts);
    setBusy(false);
    if (typeof r === "string") return setNote({ ok: false, text: r });
    setData(r);
    setNote({ ok: true, text: "Saved ✓ Your Secret Santa can see these." });
    setJudged(true);
  }

  const theirs = data?.recipient;
  return (
    <div className="admin wishlist">
      {judged && (
        <button
          type="button"
          className="greed"
          aria-label="Close"
          onClick={() => setJudged(false)}
        >
          <figure>
            <img src="/greed.jpg" alt="Disgusted face" />
            <figcaption>disgusted by your greed</figcaption>
          </figure>
          <span>tap to close</span>
        </button>
      )}
      <Gift className="gilded" />
      <h2 id="panel-heading">Wish lists</h2>

      <form className="add" onSubmit={save} autoComplete="off">
        <h3>Your 3 gift ideas</h3>
        {gifts.map((g, i) => (
          <input
            key={i}
            value={g}
            onChange={(e) =>
              setGifts(gifts.map((x, j) => (j === i ? e.target.value : x)))
            }
            placeholder={`Gift idea ${i + 1}`}
            aria-label={`Gift idea ${i + 1}`}
            maxLength={120}
            disabled={busy}
            dir="auto"
          />
        ))}
        <button type="submit" disabled={busy || !gifts.some((g) => g.trim())}>
          Save my list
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
          Only the person who draws you can see this list.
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
            {theirs.gifts.length ? (
              <ol>
                {theirs.gifts.map((g, i) => (
                  <li key={i} dir="auto">
                    {g}
                  </li>
                ))}
              </ol>
            ) : (
              <p dir="auto">{theirs.name} hasn’t written any ideas yet.</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
