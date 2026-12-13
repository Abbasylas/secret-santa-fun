import { findByCode, valid } from "@/lib/roster";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

/** Checks a secret code and says whose it is. */
export async function POST(request: Request) {
  if (!valid)
    return reply(
      { error: "The organizer needs to check the names and codes." },
      409,
    );
  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  let person: Awaited<ReturnType<typeof findByCode>> = null;
  try {
    person = typeof body?.code === "string" ? await findByCode(body.code) : null;
  } catch {
    return reply({ error: "The jar is unavailable. Please try again in a moment." }, 503);
  }
  if (!person)
    return reply(
      { error: "That code doesn’t match anyone. Check it and try again." },
      401,
    );
  return reply({ name: person.name, note: person.note, admin: person.admin });
}
