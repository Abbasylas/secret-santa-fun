import { normalizeName } from "@/lib/draw";
import { currentEvent, findByCode, getRoster } from "@/lib/roster";
import { getGuesses, saveGuess } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GuessBody = { code?: unknown; guess?: unknown };

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);

/** Everyone, and who they suspect (only guesses that still fit the list). */
async function board() {
  const { roster } = await getRoster();
  const event = await currentEvent();
  const guesses = await getGuesses(event);
  return {
    event,
    rows: roster.map((name) => {
      const guess = guesses[name];
      return {
        name,
        guess: guess && roster.includes(guess) && guess !== name ? guess : null,
      };
    }),
  };
}

/** The suspects board is for everyone to see. */
export async function GET() {
  try {
    return reply(await board());
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}

/**
 * Saves who the person with this code suspects. They can change it whenever
 * they like; an empty guess clears it.
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Use the suspects page.", 415);
  const body = (await request.json().catch(() => null)) as GuessBody | null;
  if (!body || typeof body.code !== "string")
    return fail("Enter your secret code first.", 401);
  if (typeof body.guess !== "string") return fail("Pick a name first.");
  try {
    const me = await findByCode(body.code);
    if (!me) return fail("That code doesn’t match anyone.", 401);
    const { roster } = await getRoster();
    const wanted = body.guess.trim();
    const guess = wanted
      ? roster.find((n) => normalizeName(n) === normalizeName(wanted))
      : "";
    if (guess === undefined) return fail("That person isn’t on the list.");
    if (guess && normalizeName(guess) === normalizeName(me.name))
      return fail("Your Secret Santa can’t be you.");
    await saveGuess(await currentEvent(), me.name, guess);
    return reply(await board());
  } catch {
    return fail("The jar is unavailable. Please try again in a moment.", 503);
  }
}
