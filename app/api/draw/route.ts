import { showRecipientList } from "@/lib/participants";
import { currentEvent, findByCode, getRoster } from "@/lib/roster";
import { claim, getRound } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DrawBody = { code?: unknown; event?: unknown };

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const setup = () =>
  fail("The organizer needs to check the names and codes.", 409);
const unavailable = () =>
  fail("The jar is unavailable. Please try again in a moment.", 503);

/** The draw list: who has taken their turn (never who got whom). */
export async function GET() {
  try {
    const { roster, group, valid } = await getRoster();
    if (!valid) return setup();
    const exchangeId = await currentEvent();
    const round = await getRound(exchangeId);
    if (round && round.roster !== group) return setup();
    const claims = round?.claims ?? {};
    const pulled = new Set(
      Object.keys(claims).map((i) => round!.assignments[Number(i)]),
    );
    return reply({
      event: exchangeId,
      list: roster.map((name, i) => ({ name, done: Boolean(claims[i]) })),
      recipients: showRecipientList
        ? roster.map((name, i) => ({ name, done: pulled.has(i) }))
        : undefined,
    });
  } catch {
    return unavailable();
  }
}

/** Draws for the person whose secret code is sent. */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Use the draw button.", 415);
  const body = (await request.json().catch(() => null)) as DrawBody | null;
  if (!body || typeof body.code !== "string")
    return fail("Enter your secret code first.");
  try {
    const { roster, group, valid, allowed } = await getRoster();
    if (!valid) return setup();
    const exchangeId = await currentEvent();
    if (body.event !== exchangeId)
      return fail("A new round started. Refresh the page.", 409);
    const giver = await findByCode(body.code);
    if (!giver) return fail("That code doesn’t match anyone.", 403);
    // The round is fixed on the first draw, so drawing again with the same
    // code always shows the same match.
    const match = await claim(
      exchangeId,
      group,
      roster.length,
      giver.index,
      allowed,
    );
    if (match.roster !== group) return setup();
    return reply({ recipient: roster[match.recipient] });
  } catch {
    return unavailable();
  }
}
