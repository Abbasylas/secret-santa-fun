import { randomBytes } from "node:crypto";
import {
  currentEvent,
  findByCode,
  getPeople,
  normalizeCode,
  roster,
} from "@/lib/roster";
import { saveCode, saveEvent } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AdminBody = {
  /** The admin's own code, proving who is asking */
  code?: unknown;
  action?: unknown;
  name?: unknown;
  newCode?: unknown;
};

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);

async function overview() {
  const people = await getPeople();
  return {
    event: await currentEvent(),
    people: people.map((p) => ({ name: p.name, code: p.code })),
  };
}

/**
 * Admin only (the person marked admin in lib/participants.ts):
 *  - action "view": current round and everyone's codes
 *  - action "code": change one person's code
 *  - action "round": start a new round (everyone can draw again)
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

    if (body.action === "view") return reply(await overview());

    if (body.action === "code") {
      const name = typeof body.name === "string" ? body.name : "";
      const newCode =
        typeof body.newCode === "string" ? body.newCode.trim() : "";
      if (!roster.includes(name)) return fail("That person isn’t on the list.");
      if (newCode.length > 32) return fail("Keep the code under 32 characters.");
      const wanted = normalizeCode(newCode);
      if (wanted.length < 4)
        return fail("Codes need at least 4 letters or digits.");
      const people = await getPeople();
      const taken = people.find(
        (p) => p.name !== name && normalizeCode(p.code) === wanted,
      );
      if (taken) return fail(`${taken.name} already has that code.`, 409);
      await saveCode(name, newCode);
      return reply(await overview());
    }

    if (body.action === "round") {
      const event =
        "round-" +
        new Date().toISOString().slice(0, 10) +
        "-" +
        randomBytes(3).toString("hex");
      await saveEvent(event);
      return reply(await overview());
    }

    return fail("Unknown action.");
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}
