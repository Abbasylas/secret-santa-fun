import { currentEvent, findByCode, getRoster } from "@/lib/roster";
import { getRound, getWishes, saveWishes } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How many gift ideas each person can write, and how long each can be. */
const COUNT = 3;
const LENGTH = 120;

type WishBody = { code?: unknown; gifts?: unknown };

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);

/**
 * The person whose code is sent sees their own gift ideas and, once they
 * have drawn, the ideas of the one person they're buying for. Nobody else's.
 * Sending gifts saves that person's own list first.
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

    if (body.gifts !== undefined) {
      if (!Array.isArray(body.gifts) || body.gifts.length > COUNT)
        return fail(`Write up to ${COUNT} gift ideas.`);
      const gifts = body.gifts.map((g) =>
        typeof g === "string" ? g.trim().replace(/\s+/g, " ") : "",
      );
      if (gifts.some((g) => g.length > LENGTH))
        return fail(`Keep each idea under ${LENGTH} characters.`);
      if (!gifts.some(Boolean)) return fail("Write at least one gift idea.");
      await saveWishes(me.name, gifts.slice(0, COUNT));
    }

    const mine = await getWishes(me.name);
    const { roster, group } = await getRoster();
    const round = await getRound(await currentEvent());
    let recipient: { name: string; gifts: string[] } | null = null;
    if (round && round.roster === group && round.claims[me.index]) {
      const name = roster[round.assignments[me.index]];
      recipient = { name, gifts: (await getWishes(name)).filter(Boolean) };
    }
    return reply({ mine, recipient });
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}
