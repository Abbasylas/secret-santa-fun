import { randomBytes } from "node:crypto";
import { normalizeName } from "@/lib/draw";
import {
  codeLength,
  currentEvent,
  findByCode,
  getPeople,
  isBaseName,
  normalizeCode,
} from "@/lib/roster";
import {
  deletePerson,
  getRound,
  saveAsk,
  saveCode,
  saveEvent,
  savePerson,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AdminBody = {
  /** The admin's own code, proving who is asking */
  code?: unknown;
  action?: unknown;
  name?: unknown;
  newCode?: unknown;
  note?: unknown;
  /** names to leave a "more details, please" request for */
  names?: unknown;
};

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function overview(extra: Record<string, unknown> = {}) {
  const people = await getPeople();
  const event = await currentEvent();
  const round = await getRound(event);
  return {
    event,
    drawn: Object.keys(round?.claims ?? {}).length,
    people: people.map((p) => ({
      name: p.name,
      code: p.code,
      note: p.note,
      added: p.added,
    })),
    ...extra,
  };
}

/** Checks a new code: returns an error message, or "" when it's fine. */
async function checkCode(code: string, forName: string) {
  if (code.length > 32) return "Keep the code under 32 characters.";
  if (!code) return "Type the new code first.";
  const wanted = normalizeCode(code);
  if (codeLength(code) < 4)
    return "Codes need at least 4 letters or numbers (any language; spaces, symbols and emoji don’t count).";
  const taken = (await getPeople()).find(
    (p) =>
      normalizeName(p.name) !== normalizeName(forName) &&
      normalizeCode(p.code) === wanted,
  );
  return taken ? `${taken.name} already has that code.` : "";
}

const newEventId = () =>
  "round-" +
  new Date().toISOString().slice(0, 10) +
  "-" +
  randomBytes(3).toString("hex");

/**
 * When the list of people changes after someone has drawn, the old matches
 * no longer fit, so a new round starts. Returns true when it did.
 */
async function restartIfDrawn() {
  const round = await getRound(await currentEvent());
  if (!round || Object.keys(round.claims).length === 0) return false;
  await saveEvent(newEventId());
  return true;
}

/**
 * Admin only (the person marked admin in lib/participants.ts):
 *  - "view":   current round and everyone's codes
 *  - "code":   change one person's code
 *  - "add":    add a person with a code and an optional note
 *  - "remove": remove a person who was added here
 *  - "round":  start a new round (everyone can draw again)
 *  - "ask":    leave the anonymous "more wish list details" request with
 *              the named people (once each; it stays until they save)
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Use the admin panel.", 415);
  const body = (await request.json().catch(() => null)) as AdminBody | null;
  if (!body || typeof body.code !== "string")
    return fail("Enter your secret code first.", 401);
  try {
    const me = await findByCode(body.code);
    if (!me?.admin) return fail("Only the organizer can do this.", 403);
    const people = await getPeople();

    if (body.action === "view") return reply(await overview());

    if (body.action === "code") {
      const name = text(body.name);
      const newCode = text(body.newCode);
      if (!people.some((p) => p.name === name))
        return fail("That person isn’t on the list.");
      const problem = await checkCode(newCode, name);
      if (problem) return fail(problem, 409);
      await saveCode(name, newCode);
      return reply(await overview());
    }

    if (body.action === "add") {
      const name = text(body.name).replace(/\s+/g, " ");
      const newCode = text(body.newCode);
      const note = text(body.note);
      if (!name) return fail("Type the person’s name.");
      if (name.length > 30) return fail("Keep the name under 30 characters.");
      if (note.length > 300) return fail("Keep the note under 300 characters.");
      if (people.some((p) => normalizeName(p.name) === normalizeName(name)))
        return fail(`${name} is already on the list.`, 409);
      const problem = await checkCode(newCode, name);
      if (problem) return fail(problem, 409);
      const restarted = await restartIfDrawn();
      await savePerson(name, newCode, note);
      return reply(await overview({ restarted }));
    }

    if (body.action === "remove") {
      const name = text(body.name);
      const person = people.find((p) => p.name === name);
      if (!person) return fail("That person isn’t on the list.");
      if (!person.added || isBaseName(name))
        return fail("Only people added here can be removed.");
      if (people.length <= 2)
        return fail("At least two people are needed for a draw.");
      const restarted = await restartIfDrawn();
      await deletePerson(name);
      return reply(await overview({ restarted }));
    }

    if (body.action === "ask") {
      const wanted = Array.isArray(body.names) ? body.names.map(text) : [];
      const found = wanted.map((n) =>
        people.find((p) => normalizeName(p.name) === normalizeName(n)),
      );
      const missing = wanted.filter((_, i) => !found[i]);
      if (!wanted.length || missing.length)
        return fail(
          missing.length
            ? `Not on the list: ${missing.join(", ")}.`
            : "Name who to ask.",
        );
      const event = await currentEvent();
      for (const person of found) await saveAsk(event, person!.name);
      return reply({ asked: found.map((p) => p!.name) });
    }

    if (body.action === "round") {
      await saveEvent(newEventId());
      return reply(await overview());
    }

    return fail("Unknown action.");
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}
