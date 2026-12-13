"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type CSSProperties,
} from "react";
import {
  Check,
  CircleHelp,
  Gift,
  LockKeyhole,
  Search,
  Music2,
  ShieldCheck,
  Snowflake,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { normalizeName } from "@/lib/draw";
import { themes } from "@/lib/themes";
import { Soundtrack } from "@/components/soundtrack";
import { MidWarning, startAlarm, stopAlarm } from "@/components/mid-warning";
import { SceneMotifs } from "@/components/motifs";
import { GlassJar } from "@/components/glass-jar";
import {
  WelcomeGate,
  forgetCode,
  rememberCode,
  type Me,
} from "@/components/welcome-gate";
import { AdminPanel } from "@/components/admin-panel";
import { WishList } from "@/components/wish-list";
import { Suspects } from "@/components/suspects";
import { budget } from "@/lib/budget";
import { preloadSurprises } from "@/lib/surprise-images";

type Roster = { name: string; done: boolean }[];
type State = {
  event: string;
  list: Roster;
  recipients?: Roster;
};
type Panel =
  | "help"
  | "list"
  | "credits"
  | "admin"
  | "wishes"
  | "suspects"
  | "folded"
  | "open"
  | null;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
function Star({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 44 56"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m22 0 2 23 11-10-8 13 17 2-17 2 8 13-11-10-2 23-2-23L9 43l8-13-17-2 17-2-8-13 11 10Z" />
    </svg>
  );
}

function Weather() {
  return (
    <div className="flakes" aria-hidden="true">
      {Array.from({ length: 68 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 47) % 101) + "%",
            width: 1.5 + (i % 5) * 0.8,
            opacity: 0.23 + (i % 5) * 0.12,
            animationDuration: (i % 11) + 8 + "s",
            animationDelay: -((i * 7.47) % 19) + "s",
          }}
        />
      ))}
    </div>
  );
}
export default function Home() {
  const [idx, choose] = useState(0),
    song = themes[idx];
  const [snow, setSnow] = useState(true);
  const [warn, setWarn] = useState(false);
  const [muted, setMutedForAlarm] = useState(false);
  const closeWarning = useCallback(() => {
    stopAlarm();
    setWarn(false);
  }, []);
  const [data, setData] = useState<State | null>(null);
  // Name whose match this tab can show again after an interrupted reveal.
  const [pendingName, setPendingName] = useState("");
  const [recipients, viewRecipients] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  /** Someone is waiting for more details in this person's wish list. */
  const [asked, setAsked] = useState(false);
  const [recipient, setRecipient] = useState(""),
    [error, setError] = useState(""),
    [offline, setOffline] = useState("");
  const [busy, setBusy] = useState(false),
    [panel, setPanel] = useState<Panel>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    drawing = useRef(false);
  const ticket = useRef("");
  const progress = data?.list.filter((p) => p.done).length ?? 0;
  const complete = !!data && progress === data.list.length;
  const myTurnUsed =
    !!me && !!data?.list.find((p) => p.name === me.name)?.done;
  // A code always shows its own match again (any device).
  const recover = myTurnUsed || (!!me && pendingName === me.name);
  const enter = useCallback((person: Me) => {
    setMe(person);
    setError("");
  }, []);
  function switchPerson() {
    forgetCode();
    ticket.current = "";
    setPendingName("");
    setError("");
    setMe(null);
  }
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/draw", { cache: "no-store" });
      const body = (await res.json()) as State & { error: string };
      if (!res.ok) {
        setOffline(body.error);
        return;
      }
      setOffline("");
      setData(body);
      try {
        const last = JSON.parse(
          sessionStorage.getItem("pending-ticket") || "{}",
        );
        const pending = body.list.find(
          (p) =>
            p.done && last.owner === body.event + "|" + normalizeName(p.name),
        );
        setPendingName(pending?.name ?? "");
      } catch {}
    } catch {
      setOffline("Can’t connect to the jar. Tap to retry.");
    }
  }, []);
  useEffect(() => {
    // Initial fetch of the draw list; state updates happen after the request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const tick = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    window.addEventListener("focus", refresh);
    try {
      const n = Number(localStorage.getItem("artist"));
      choose(themes[n] ? n : 0);
      setSnow(localStorage.getItem("snow") !== "off");
    } catch {}
    return () => {
      clearInterval(tick);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    // Get the wish list surprise pictures ready as soon as someone logs in.
    if (me) preloadSurprises();
  }, [me]);
  useEffect(() => {
    // Look for a request for more wish list details (on login, whenever a
    // panel closes, and every 20 seconds while the page is open).
    if (!me || panel) return;
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch("/api/wishes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: me.code }),
          cache: "no-store",
        });
        const body = (await res.json()) as { asked?: boolean };
        if (alive && res.ok) setAsked(Boolean(body.asked));
      } catch {}
    };
    void check();
    const tick = setInterval(() => {
      if (!document.hidden) void check();
    }, 20000);
    return () => {
      alive = false;
      clearInterval(tick);
    };
  }, [me, panel]);
  useEffect(() => {
    if (panel) {
      if (!dialog.current?.open) dialog.current?.showModal();
      dialog.current?.querySelector<HTMLButtonElement>("[data-focus]")?.focus();
    } else dialog.current?.close();
  }, [panel]);
  function dismiss() {
    if (panel === "folded") return;
    if (panel === "open") {
      setRecipient("");
      setPendingName("");
      ticket.current = "";
      try {
        sessionStorage.removeItem("pending-ticket");
      } catch {}
    }
    setPanel(null);
  }
  function handleDraw(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    if (!data || offline) {
      refresh();
      return;
    }
    if (!drawing.current) void draw(data, me);
  }
  async function draw(state: State, person: Me) {
    drawing.current = true;
    setError("");
    setBusy(true);
    const owner = state.event + "|" + normalizeName(person.name);
    try {
      if (!ticket.current) {
        try {
          const last = JSON.parse(
            sessionStorage.getItem("pending-ticket") || "{}",
          );
          if (last.owner === owner) ticket.current = last.id;
        } catch {}
        if (!ticket.current) ticket.current = crypto.randomUUID();
        try {
          sessionStorage.setItem(
            "pending-ticket",
            JSON.stringify({ owner, id: ticket.current }),
          );
        } catch {}
      }
      const res = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: person.code,
          event: state.event,
          ticket: ticket.current,
        }),
      });
      const result = (await res.json()) as { recipient: string; error: string };
      if (!res.ok) {
        setError(result.error);
        if (res.status === 409) {
          setPendingName("");
          ticket.current = "";
          try {
            sessionStorage.removeItem("pending-ticket");
          } catch {}
        }
        refresh();
        return;
      }
      await delay(
        matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900,
      );
      setRecipient(result.recipient);
      setPanel("folded");
      refresh();
    } catch {
      setError("Connection interrupted. Tap the jar again in this tab.");
    } finally {
      setBusy(false);
      drawing.current = false;
    }
  }
  return (
    <main
      className={
        "world " +
        song.scene +
        (snow ? "" : " still") +
        (busy ? " drawing" : "")
      }
    >
      <div
        key={idx}
        className="scene"
        style={
          { "--picture": "url(/" + song.scene + ".webp)" } as CSSProperties
        }
        aria-hidden="true"
      >
        <div />
        <div />
        <div />
      </div>
      <SceneMotifs theme={song.id} />
      {snow && <Weather />}
      <header>
        <button
          className="help glass"
          disabled={busy}
          onClick={() => setPanel("help")}
          aria-label="How it works"
        >
          <CircleHelp size={19} />
          <span>How it works</span>
        </button>
        <nav className="themes glass" aria-label="Artist theme">
          {themes.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={idx === i}
              onClick={() => {
                choose(i);
                if (item.id === "pilots") {
                  if (!muted) startAlarm();
                  setWarn(true);
                }
                try {
                  localStorage.setItem("artist", String(i));
                } catch {}
              }}
            >
              <img src={"/" + item.id + ".webp"} alt="" />
              <span>{item.artist}</span>
            </button>
          ))}
        </nav>
        <button
          className="roster glass"
          disabled={busy}
          onClick={() => {
            refresh();
            viewRecipients(false);
            setPanel("list");
          }}
          aria-label={
            "Draw list, " +
            progress +
            " of " +
            (data?.list.length ?? "…") +
            " drawn"
          }
        >
          <UsersRound size={19} />
          <span>Draw list</span>
          <b>
            {progress} / {data?.list.length ?? "…"}
          </b>
        </button>
      </header>
      <section className="center">
        <div className="intro">
          <h1>
            <span className="decoration">
              <Star />
              <Star />
              <Star />
            </span>
            Secret <em>Santa</em>
            <span className="decoration">
              <Star />
              <Star />
              <Star />
            </span>
          </h1>
          <p>
            {me ? (
              <>
                Hi <b>{me.name}</b>, find out who you’re gifting this
                Christmas.
              </>
            ) : (
              "Find out who you’re gifting this Christmas."
            )}
          </p>
        </div>
        <div className="jar">
          <div className="glow" />
          <button
            type="submit"
            form="draw"
            aria-label="Pull a paper from the jar"
            disabled={busy || !me || (myTurnUsed && !recover)}
          >
            <GlassJar theme={song.id} />
            <Star className="shine" />
            <Star className="shine" />
            <Star className="shine" />
            <Star className="shine" />
          </button>
          {busy && <div className="flying" />}
        </div>
        <form id="draw" onSubmit={handleDraw} autoComplete="off">
          {complete && !recipient && !recover ? (
            <button
              className="primary"
              type="button"
              onClick={() => setPanel("list")}
            >
              <Check /> Everyone has drawn
            </button>
          ) : (
            <>
              <button
                className="primary"
                disabled={
                  busy || !me || (!data && !offline) || (myTurnUsed && !recover)
                }
                type="submit"
              >
                <Gift strokeWidth={1.7} size={23} />
                {busy
                  ? "Drawing…"
                  : offline
                    ? "Reconnect"
                    : recover
                      ? "Show my match again"
                      : myTurnUsed
                        ? "You’ve already drawn"
                        : "Draw a name"}
              </button>
            </>
          )}
          <div className="status" aria-live="polite">
            {offline ? (
              <button type="button" onClick={refresh}>
                {offline}
              </button>
            ) : error ? (
              <span>{error}</span>
            ) : (
              <>
                <LockKeyhole size={14} />
                {complete ? "All names have been drawn" : "One draw per person"}
              </>
            )}
          </div>
          <p className="budget">
            <b>{budget.short}</b> · spending less is totally normal
          </p>
          {me && (
            <button type="button" className="text switch" onClick={switchPerson}>
              Not {me.name}? Use another code
            </button>
          )}
          {me && (
            <button
              type="button"
              className="text organizer"
              disabled={busy}
              onClick={() => setPanel("wishes")}
            >
              <Gift size={15} /> Wish lists
              {asked && <span className="badge">1 request</span>}
            </button>
          )}
          {me && (
            <button
              type="button"
              className="text organizer"
              disabled={busy}
              onClick={() => setPanel("suspects")}
            >
              <Search size={15} /> Were the suspects caught?
            </button>
          )}
          {me?.admin && (
            <button
              type="button"
              className="text organizer"
              disabled={busy}
              onClick={() => setPanel("admin")}
            >
              <ShieldCheck size={15} /> Organizer tools
            </button>
          )}
        </form>
      </section>
      <footer>
        <Soundtrack song={song} hold={warn} onMute={setMutedForAlarm} />
        <button
          className="snow glass"
          aria-pressed={snow}
          aria-label="Falling snow"
          title={snow ? "Turn snow off" : "Turn snow on"}
          onClick={() => {
            setSnow(!snow);
            try {
              localStorage.setItem("snow", snow ? "off" : "on");
            } catch {}
          }}
        >
          <Snowflake size={23} strokeWidth={1.5} />
        </button>
      </footer>

      <dialog
        ref={dialog}
        className={panel || ""}
        aria-labelledby="panel-heading"
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClick={(e) => {
          if (e.target === dialog.current && panel !== "open") dismiss();
        }}
      >
        {panel === "folded" ? (
          <button
            className="sealed"
            data-focus
            onClick={() => setPanel("open")}
          >
            <span className="envelope">
              <i>
                <Star />
              </i>
            </span>
            <strong id="panel-heading">Tap to open</strong>
          </button>
        ) : panel === "open" ? (
          <section className="letter">
            <div className="paper">
              <Star />
              <p id="panel-heading">You’re Secret Santa for</p>
              <h2 dir="auto">{recipient}</h2>
              <span>Keep it a secret until Christmas!</span>
              <span className="budget">{budget.note}</span>
              <button
                className="text organizer"
                onClick={() => setPanel("wishes")}
              >
                <Gift size={15} /> See their wish list
              </button>
              <Star />
            </div>
            <button className="primary" data-focus onClick={dismiss}>
              <LockKeyhole size={18} /> Hide my match
            </button>
          </section>
        ) : (
          panel && (
            <section className="contents">
              <button className="close" aria-label="Close" onClick={dismiss}>
                <X />
              </button>
              {panel === "suspects" && me ? (
                <Suspects me={me} />
              ) : panel === "wishes" && me ? (
                <WishList me={me} />
              ) : panel === "admin" && me?.admin ? (
                <AdminPanel
                  me={me}
                  onCodeChanged={(code) => {
                    rememberCode(code);
                    setMe({ ...me, code });
                  }}
                  onNewRound={() => {
                    setRecipient("");
                    setPendingName("");
                    setError("");
                    ticket.current = "";
                    try {
                      sessionStorage.removeItem("pending-ticket");
                    } catch {}
                    refresh();
                  }}
                />
              ) : panel === "help" ? (
                <>
                  <Gift className="gilded" />
                  <h2 id="panel-heading">How it works</h2>
                  <p>
                    Pick an artist to change the scene and soundtrack. The song
                    plays by itself; use the speaker button to mute it.
                  </p>
                  <p>
                    Come in with the secret code you were given. Then tap the
                    jar or <b>Draw a name</b> to pull your letter.
                  </p>
                  <p>
                    Open your letter in private. Remember the name before you
                    hide it. Everyone gets one turn, and you can’t draw
                    yourself.
                  </p>
                  <button className="text" onClick={() => setPanel("credits")}>
                    Music & artwork credits
                  </button>
                </>
              ) : panel === "credits" ? (
                <>
                  <Music2 className="gilded" />
                  <h2 id="panel-heading">Music & artwork</h2>
                  <p>
                    Official recordings play through YouTube. Playback depends
                    on your browser and country.
                  </p>
                  {themes.map((t) => (
                    <p key={t.id}>
                      <b>{t.artist} · </b>
                      <a
                        href={"https://www.youtube.com/watch?v=" + t.youtube[0]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t.title}
                      </a>
                      <br />
                      <a
                        href={
                          "https://commons.wikimedia.org/wiki/File:" + t.source
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t.credit}
                      </a>{" "}
                      ·{" "}
                      <a
                        href={
                          "https://creativecommons.org/licenses/" +
                          t.license +
                          "/"
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t.label}
                      </a>
                    </p>
                  ))}
                  <p>
                    Wikimedia Commons photos cropped and compressed under their
                    respective licenses. Original generated winter scenes and
                    jar. Fan-made and unaffiliated.
                  </p>
                  <button className="text" onClick={() => setPanel("help")}>
                    How it works
                  </button>
                </>
              ) : (
                <>
                  <UsersRound className="gilded" />
                  <h2 id="panel-heading">Draw list</h2>
                  {data?.recipients && (
                    <div className="tabs">
                      <button
                        aria-pressed={!recipients}
                        onClick={() => viewRecipients(false)}
                      >
                        Givers
                      </button>
                      <button
                        aria-pressed={recipients}
                        onClick={() => viewRecipients(true)}
                      >
                        Recipients
                      </button>
                    </div>
                  )}
                  <p>
                    {progress} of {data?.list.length ?? "…"} people have drawn.{" "}
                    {recipients && data?.recipients
                      ? "Crossed-out names have been pulled from the jar."
                      : "Crossed-out names have taken their turn."}
                  </p>
                  {offline && (
                    <button className="text" onClick={refresh}>
                      {offline}
                    </button>
                  )}
                  <ul>
                    {(recipients && data?.recipients
                      ? data.recipients
                      : data?.list
                    )?.map((p) => (
                      <li key={p.name}>
                        {p.done ? (
                          <s>
                            <Check size={17} />
                            {p.name}
                          </s>
                        ) : (
                          <span className={p.name === me?.name ? "you" : ""}>
                            <UserRound size={16} />
                            {p.name}
                            {p.name === me?.name && " (you)"}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )
        )}
      </dialog>
      {warn && <MidWarning onClose={closeWarning} />}
      {!me && <WelcomeGate onEnter={enter} />}
    </main>
  );
}
