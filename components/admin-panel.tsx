"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import type { Me } from "@/components/welcome-gate";

type Overview = { event: string; people: { name: string; code: string }[] };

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

  async function run(payload: Record<string, string>, done: string) {
    setBusy(true);
    setStatus("");
    const r = await call(me, payload);
    setBusy(false);
    if (typeof r === "string") {
      setStatus(r);
      return false;
    }
    setData(r);
    setStatus(done);
    return true;
  }

  async function changeCode(e: FormEvent, name: string) {
    e.preventDefault();
    const newCode = (drafts[name] ?? "").trim();
    if (!newCode) return;
    const ok = await run(
      { action: "code", name, newCode },
      `${name}’s code is now “${newCode}”.`,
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
        Only you can see this. Change anyone’s code here, then send them the new
        one privately. Codes need at least 4 letters or digits; case and spaces
        don’t matter.
      </p>
      {data && (
        <>
          <div className="codes">
            {data.people.map((p) => (
              <div className="row" key={p.name}>
                <form onSubmit={(e) => changeCode(e, p.name)} autoComplete="off">
                  <span>
                    <b>{p.name}</b>
                    <code>{p.code}</code>
                  </span>
                  <input
                    value={drafts[p.name] ?? ""}
                    onChange={(e) =>
                      setDrafts((d) => ({ ...d, [p.name]: e.target.value }))
                    }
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
                </form>
              </div>
            ))}
          </div>
          <p className="round">
            Current round: <code>{data.event}</code>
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
