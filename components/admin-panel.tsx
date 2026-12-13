"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import type { Me } from "@/components/welcome-gate";

type Overview = {
  event: string;
  /** How many people have drawn in the current round */
  drawn: number;
  /** True when this change started a new round */
  restarted?: boolean;
  people: { name: string; code: string; note: string; added: boolean }[];
};

async function call(
  me: Me,
  payload: Record<string, string>,
): Promise<Overview | string> {
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: me.code, ...payload }),
    });
    const body = (await res.json()) as Overview & { error?: string };
    if (!res.ok) return body.error ?? "That didn’t work.";
    return body;
  } catch {
    return "Can’t reach the jar. Check the connection and try again.";
  }
}

/** Organizer tools: everyone's codes, and starting a new round. */
export function AdminPanel({
  me,
  onCodeChanged,
  onNewRound,
}: {
  me: Me;
  /** Called when the admin changes their own code. */
  onCodeChanged: (code: string) => void;
  onNewRound: () => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newNote, setNewNote] = useState("");
  /** Message shown right under a person's row (or "add" for the add form). */
  const [notes, setNotes] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});
  const tell = (key: string, ok: boolean, text: string) =>
    setNotes((n) => ({ ...n, [key]: { ok, text } }));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("Loading…");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void call(me, { action: "view" }).then((r) => {
      if (typeof r === "string") setStatus(r);
      else {
        setData(r);
        setStatus("");
      }
    });
    // Load once when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Sends an action; the result (or the reason it was refused) is shown under
   * the row it belongs to (key), so it's visible right where Abbas tapped.
   */
  async function run(
    payload: Record<string, string>,
    done: string,
    key?: string,
  ) {
    setBusy(true);
    setStatus("");
    const r = await call(me, payload);
    setBusy(false);
    if (typeof r === "string") {
      if (key) tell(key, false, r);
      else setStatus(r);
      return false;
    }
    setData(r);
    const text = r.restarted
      ? done + " A new round started, so everyone draws again."
      : done;
    if (key) tell(key, true, text);
    else setStatus(text);
    if (r.restarted) onNewRound();
    return true;
  }

  /** Asks first when a change to the list would restart a round. */
  function confirmRestart(what: string) {
    if (!data?.drawn) return true;
    return window.confirm(
      `${data.drawn} ${data.drawn === 1 ? "person has" : "people have"} already drawn. ${what} changes who can be matched, so a new round will start and everyone draws again. Continue?`,
    );
  }

  async function addPerson(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    const code = newCode.trim();
    if (!name || !code) {
      tell("add", false, "Type a name and a code for the new person.");
      return;
    }
    if (!confirmRestart(`Adding ${name}`)) return;
    const ok = await run(
      { action: "add", name, newCode: code, note: newNote.trim() },
      `Saved ✓ ${name} was added and can log in with “${code}”.`,
      "add",
    );
    if (!ok) return;
    setNewName("");
    setNewCode("");
    setNewNote("");
  }

  async function removePerson(name: string) {
    if (!window.confirm(`Remove ${name} from the Secret Santa?`)) return;
    if (!confirmRestart(`Removing ${name}`)) return;
    await run({ action: "remove", name }, `${name} was removed.`, "add");
  }

  async function changeCode(e: FormEvent, name: string) {
    e.preventDefault();
    const newCode = (drafts[name] ?? "").trim();
    if (!newCode) {
      tell(name, false, "Type the new code first.");
      return;
    }
    const ok = await run(
      { action: "code", name, newCode },
      `Saved ✓ ${name} can now log in with “${newCode}”.`,
      name,
    );
    if (!ok) return;
    setDrafts((d) => ({ ...d, [name]: "" }));
    if (name === me.name) onCodeChanged(newCode);
  }

  async function newRound() {
    if (
      !window.confirm(
        "Start a new round? Everyone will be able to draw again with new matches. The current matches can’t be shown on the site after this.",
      )
    )
      return;
    if (await run({ action: "round" }, "New round started. Everyone can draw again."))
      onNewRound();
  }

  return (
    <div className="admin">
      <ShieldCheck className="gilded" />
      <h2 id="panel-heading">Organizer</h2>
      <p>
        Only you can see this. Each person’s current code is shown under their
        name. Type a new one and tap Save, then send it to them privately.
        Codes need at least 4 letters or numbers, in any language; case and
        spaces don’t matter.
      </p>
      {data && (
        <>
          <div className="codes">
            {data.people.map((p) => (
              <div className="row" key={p.name}>
                <form onSubmit={(e) => changeCode(e, p.name)} autoComplete="off">
                  <span>
                    <b>{p.name}</b>
                    <span className="current">
                      Code: <code>{p.code}</code>
                    </span>
                    {p.added && (
                      <button
                        type="button"
                        className="remove"
                        onClick={() => removePerson(p.name)}
                        disabled={busy}
                        aria-label={`Remove ${p.name}`}
                        title={`Remove ${p.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </span>
                  <input
                    value={drafts[p.name] ?? ""}
                    onChange={(e) => {
                      setDrafts((d) => ({ ...d, [p.name]: e.target.value }));
                      setNotes((n) => ({ ...n, [p.name]: { ok: true, text: "" } }));
                    }}
                    placeholder="New code"
                    aria-label={`New code for ${p.name}`}
                    maxLength={32}
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={busy}
                  />
                  <button
                    type="submit"
                    disabled={busy || !(drafts[p.name] ?? "").trim()}
                  >
                    Save
                  </button>
                  {notes[p.name]?.text && (
                    <p
                      className={"rowNote " + (notes[p.name].ok ? "ok" : "bad")}
                      role={notes[p.name].ok ? "status" : "alert"}
                    >
                      {notes[p.name].text}
                    </p>
                  )}
                </form>
              </div>
            ))}
          </div>
          <form className="add" onSubmit={addPerson} autoComplete="off">
            <h3>
              <UserPlus size={17} /> Add a person
            </h3>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name"
              aria-label="New person’s name"
              maxLength={30}
              disabled={busy}
            />
            <input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Their secret code"
              aria-label="New person’s secret code"
              maxLength={32}
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
            />
            <input
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Welcome note (optional)"
              aria-label="Welcome note for the new person (optional)"
              maxLength={300}
              disabled={busy}
            />
            <button
              type="submit"
              disabled={busy || !newName.trim() || !newCode.trim()}
            >
              Add
            </button>
            {notes.add?.text && (
              <p
                className={"rowNote " + (notes.add.ok ? "ok" : "bad")}
                role={notes.add.ok ? "status" : "alert"}
              >
                {notes.add.text}
              </p>
            )}
          </form>
          <p className="round">
            Current round: <code>{data.event}</code> · {data.drawn} of{" "}
            {data.people.length} drawn
          </p>
          <button className="primary" onClick={newRound} disabled={busy}>
            <RefreshCw size={18} /> Start a new round
          </button>
        </>
      )}
      <div className="status" aria-live="polite">
        {status}
      </div>
    </div>
  );
}
