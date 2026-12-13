import { currentEvent, findByCode, getRoster } from "@/lib/roster";
import {
  deleteWishes,
  getRound,
  getWishes,
  saveWishes,
  wishText,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How long a wish list can be: plenty of room to be expressive. */
const WISH_LIMIT = 5000;

type WishBody = {
  code?: unknown;
  text?: unknown;
  gifts?: unknown;
  /** true deletes the person's own list */
  delete?: unknown;
};

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);

/**
 * The person whose code is sent sees their own wish list and, once they
 * have drawn, the list of the one person they're buying for. Nobody else's.
 * Sending text saves that person's own list first; delete: true removes it.
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Use the wish list form.", 415);
  const body = (await request.json().catch(() => null)) as WishBody | null;
  if (!body || typeof body.code !== "string")
    return fail("Enter your secret code first.", 401);
  try {
    const me = await findByCode(body.code);
    if (!me) return fail("That code doesn’t match anyone.", 401);

    if (body.delete === true) await deleteWishes(me.name);

    // "gifts" is what pages opened before this update still send.
    const sent = body.text ?? body.gifts;
    if (sent !== undefined && body.delete !== true) {
      if (typeof sent !== "string" && !Array.isArray(sent))
        return fail("Write your wish list first.");
      const text = wishText(typeof sent === "string" ? [sent] : sent)
        .replace(/\r\n?/g, "\n")
        .replace(/\n{4,}/g, "\n\n\n");
      if (!text) return fail("Write at least one gift idea.");
      if (text.length > WISH_LIMIT)
        return fail(`Keep it under ${WISH_LIMIT} characters.`);
      await saveWishes(me.name, text);
    }

    const mine = await getWishes(me.name);
    const { roster, group } = await getRoster();
    const round = await getRound(await currentEvent());
    let recipient: { name: string; text: string } | null = null;
    if (round && round.roster === group && round.claims[me.index]) {
      const name = roster[round.assignments[me.index]];
      recipient = { name, text: await getWishes(name) };
    }
    return reply({ mine, recipient });
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}
