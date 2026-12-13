import { promises as fs } from "node:fs";
import path from "node:path";
import { kv } from "@/lib/kv";
import { shuffle } from "@/lib/draw";

/*
 * Draw results are kept in Redis when one is connected to the Vercel project
 * (see lib/kv.ts for the variables it looks for). Without it, for local
 * development, they go to data/draws.json. On Vercel there is no lasting
 * disk, so without Redis every save fails with a clear error instead.
 *
 * The whole round (who gives to whom) is created once, on the first draw,
 * with an atomic "set if missing", so two people drawing at the same moment
 * always share one round. Each person's claim is also atomic.
 */
export type Round = {
  /** JSON list of the names this round was drawn for */
  roster: string;
  /** assignments[giver] = recipient (indexes into the sorted roster) */
  assignments: number[];
  /** claims[giver] = when that person drew */
  claims: Record<string, string>;
};
type Plan = Omit<Round, "claims">;
type Allowed = (giver: number, recipient: number) => boolean;

const redis = kv;
const missing =
  "No Redis connected: draws can't be saved. Connect a Redis database (Upstash) in the Vercel project's Storage tab and redeploy.";

/** Which storage this deployment uses. */
export const storageKind = kv?.kind ?? (process.env.VERCEL ? "none" : "file");

const parse = <T>(text: string | null): T | null =>
  text == null ? null : (JSON.parse(text) as T);

const roundKey = (event: string) => `santa:${event}:round`;
const claimsKey = (event: string) => `santa:${event}:claims`;

/* ---------- Redis ---------- */

async function redisRound(event: string): Promise<Round | null> {
  const [plan, claims] = await Promise.all([
    redis!.get(roundKey(event)).then((t) => parse<Plan>(t)),
    redis!.hgetall(claimsKey(event)),
  ]);
  return plan ? { ...plan, claims } : null;
}

async function redisClaim(
  event: string,
  roster: string,
  size: number,
  giver: number,
  allowed: Allowed,
) {
  await redis!.set(
    roundKey(event),
    JSON.stringify({ roster, assignments: shuffle(size, allowed) }),
    true,
  );
  const plan = parse<Plan>(await redis!.get(roundKey(event)));
  if (!plan) throw Error("Round missing after create.");
  if (plan.roster === roster)
    await redis!.hsetnx(
      claimsKey(event),
      String(giver),
      new Date().toISOString(),
    );
  return { roster: plan.roster, recipient: plan.assignments[giver] };
}

/* ---------- Local file (development) ---------- */

const file = path.join(process.cwd(), "data", "draws.json");
let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

function noDisk() {
  if (process.env.VERCEL) {
    console.error(missing);
    throw Error(missing);
  }
}

async function read(): Promise<Record<string, Round>> {
  noDisk();
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function write(data: Record<string, Round>) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = file + "." + process.pid + ".tmp";
  await fs.writeFile(temp, JSON.stringify(data, null, 2));
  await fs.rename(temp, file);
}

function fileClaim(
  event: string,
  roster: string,
  size: number,
  giver: number,
  allowed: Allowed,
) {
  return locked(async () => {
    const data = await read();
    const round = (data[event] ??= {
      roster,
      assignments: shuffle(size, allowed),
      claims: {},
    });
    if (round.roster === roster && !round.claims[giver]) {
      round.claims[giver] = new Date().toISOString();
      await write(data);
    }
    return { roster: round.roster, recipient: round.assignments[giver] };
  });
}

/* ---------- Settings: code changes and the current round ---------- */

export type Settings = {
  /** Current round ID; missing means exchangeId from participants.ts */
  event?: string;
  /** name → code, overriding participants.ts */
  codes: Record<string, string>;
  /** People added from the organizer panel: name → note ("" for none) */
  extra: Record<string, string>;
};

const settingsFile = path.join(process.cwd(), "data", "settings.json");
const eventKey = "santa:event";
const codesKey = "santa:codes";
const extraKey = "santa:extra";

async function readSettingsFile(): Promise<Settings> {
  noDisk();
  try {
    const saved = JSON.parse(await fs.readFile(settingsFile, "utf8"));
    return { codes: {}, extra: {}, ...saved };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return { codes: {}, extra: {} };
    throw error;
  }
}

async function writeSettingsFile(settings: Settings) {
  await fs.mkdir(path.dirname(settingsFile), { recursive: true });
  const temp = settingsFile + "." + process.pid + ".tmp";
  await fs.writeFile(temp, JSON.stringify(settings, null, 2));
  await fs.rename(temp, settingsFile);
}

export async function getSettings(): Promise<Settings> {
  if (!redis) return locked(readSettingsFile);
  const [event, codes, extra] = await Promise.all([
    redis.get(eventKey),
    redis.hgetall(codesKey),
    redis.hgetall(extraKey),
  ]);
  return { event: event ?? undefined, codes, extra };
}

export async function saveCode(name: string, code: string) {
  if (redis) {
    await redis.hset(codesKey, name, code);
    return;
  }
  await locked(async () => {
    const settings = await readSettingsFile();
    settings.codes[name] = code;
    await writeSettingsFile(settings);
  });
}

/** Adds a person (or updates one added earlier) with their code and note. */
export async function savePerson(name: string, code: string, note: string) {
  if (redis) {
    await redis.hset(codesKey, name, code);
    await redis.hset(extraKey, name, note);
    return;
  }
  await locked(async () => {
    const settings = await readSettingsFile();
    settings.codes[name] = code;
    settings.extra[name] = note;
    await writeSettingsFile(settings);
  });
}

/** Removes a person who was added from the organizer panel. */
export async function deletePerson(name: string) {
  if (redis) {
    await redis.hdel(extraKey, name);
    await redis.hdel(codesKey, name);
    return;
  }
  await locked(async () => {
    const settings = await readSettingsFile();
    delete settings.extra[name];
    delete settings.codes[name];
    await writeSettingsFile(settings);
  });
}

export async function saveEvent(event: string) {
  if (redis) {
    await redis.set(eventKey, event);
    return;
  }
  await locked(async () => {
    const settings = await readSettingsFile();
    settings.event = event;
    await writeSettingsFile(settings);
  });
}

/* ---------- Public API ---------- */

export function getRound(event: string): Promise<Round | null> {
  if (redis) return redisRound(event);
  return locked(async () => (await read())[event] ?? null);
}

/**
 * Draws for the giver, creating the round on the first draw. Drawing again
 * returns the same recipient, so a person can always see their match again.
 */
export function claim(
  event: string,
  roster: string,
  size: number,
  giver: number,
  allowed: Allowed,
) {
  return redis
    ? redisClaim(event, roster, size, giver, allowed)
    : fileClaim(event, roster, size, giver, allowed);
}

/* ---------- Wish lists: free text per person ---------- */

const wishesKey = "santa:wishes";
const wishesFile = path.join(process.cwd(), "data", "wishes.json");

async function readWishesFile(): Promise<Record<string, unknown>> {
  noDisk();
  try {
    return JSON.parse(await fs.readFile(wishesFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

/**
 * A saved wish list as text. Lists saved before were up to 3 separate gift
 * ideas; those are joined into one text, one idea per line, so nothing that
 * was written is lost.
 */
export function wishText(saved: unknown): string {
  if (typeof saved === "string") return saved.trim();
  if (Array.isArray(saved))
    return saved
      .map((g) => String(g ?? "").trim())
      .filter(Boolean)
      .join("\n");
  return "";
}

/** A person's wish list ("" when they haven't written one). */
export async function getWishes(name: string): Promise<string> {
  if (redis) {
    const raw = (await redis.hgetall(wishesKey))[name];
    if (raw == null) return "";
    try {
      return wishText(JSON.parse(raw));
    } catch {
      return wishText(raw);
    }
  }
  return locked(async () => wishText((await readWishesFile())[name]));
}

export async function saveWishes(name: string, text: string) {
  if (redis) {
    await redis.hset(wishesKey, name, JSON.stringify(text));
    return;
  }
  await locked(async () => {
    const all = await readWishesFile();
    all[name] = text;
    await fs.mkdir(path.dirname(wishesFile), { recursive: true });
    const temp = wishesFile + "." + process.pid + ".tmp";
    await fs.writeFile(temp, JSON.stringify(all, null, 2));
    await fs.rename(temp, wishesFile);
  });
}

/** Deletes a person's wish list. */
export async function deleteWishes(name: string) {
  if (redis) {
    await redis.hdel(wishesKey, name);
    return;
  }
  await locked(async () => {
    const all = await readWishesFile();
    delete all[name];
    await fs.mkdir(path.dirname(wishesFile), { recursive: true });
    const temp = wishesFile + "." + process.pid + ".tmp";
    await fs.writeFile(temp, JSON.stringify(all, null, 2));
    await fs.rename(temp, wishesFile);
  });
}

/* ---------- "More details, please": anonymous requests ---------- */

/*
 * A request is stored against the person who should add details, and only
 * says that one is waiting (a time). It never records who asked, so nothing
 * stored can reveal a Secret Santa. It belongs to one round.
 */
const asksFile = path.join(process.cwd(), "data", "asks.json");
const asksKey = (event: string) => `santa:${event}:asks`;

async function readAsksFile(): Promise<Record<string, Record<string, string>>> {
  noDisk();
  try {
    return JSON.parse(await fs.readFile(asksFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function writeAsksFile(all: Record<string, Record<string, string>>) {
  await fs.mkdir(path.dirname(asksFile), { recursive: true });
  const temp = asksFile + "." + process.pid + ".tmp";
  await fs.writeFile(temp, JSON.stringify(all, null, 2));
  await fs.rename(temp, asksFile);
}

/** Whether a request for more details is waiting for this person. */
export async function hasAsk(event: string, name: string): Promise<boolean> {
  if (redis) return name in (await redis.hgetall(asksKey(event)));
  return locked(async () => Boolean((await readAsksFile())[event]?.[name]));
}

/** Leaves a request for this person (one at a time; asking again does nothing). */
export async function saveAsk(event: string, name: string) {
  if (redis) {
    await redis.hsetnx(asksKey(event), name, new Date().toISOString());
    return;
  }
  await locked(async () => {
    const all = await readAsksFile();
    const round = (all[event] ??= {});
    round[name] ??= new Date().toISOString();
    await writeAsksFile(all);
  });
}

/** Clears the request, once the person has updated their list. */
export async function clearAsk(event: string, name: string) {
  if (redis) {
    await redis.hdel(asksKey(event), name);
    return;
  }
  await locked(async () => {
    const all = await readAsksFile();
    if (all[event]) delete all[event][name];
    await writeAsksFile(all);
  });
}

/* ---------- Suspects: who each person thinks their Secret Santa is ---------- */

const guessesFile = path.join(process.cwd(), "data", "guesses.json");
/** Guesses belong to one round, so a new round starts with a clean slate. */
const guessesKey = (event: string) => `santa:${event}:guesses`;

async function readGuessesFile(): Promise<Record<string, Record<string, string>>> {
  noDisk();
  try {
    return JSON.parse(await fs.readFile(guessesFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

/** name → the person they suspect, for one round. */
export async function getGuesses(event: string): Promise<Record<string, string>> {
  if (redis) return redis.hgetall(guessesKey(event));
  return locked(async () => (await readGuessesFile())[event] ?? {});
}

/** Saves a guess; an empty guess takes the earlier one back. */
export async function saveGuess(event: string, name: string, guess: string) {
  if (redis) {
    if (guess) await redis.hset(guessesKey(event), name, guess);
    else await redis.hdel(guessesKey(event), name);
    return;
  }
  await locked(async () => {
    const all = await readGuessesFile();
    const round = (all[event] ??= {});
    if (guess) round[name] = guess;
    else delete round[name];
    await fs.mkdir(path.dirname(guessesFile), { recursive: true });
    const temp = guessesFile + "." + process.pid + ".tmp";
    await fs.writeFile(temp, JSON.stringify(all, null, 2));
    await fs.rename(temp, guessesFile);
  });
}

/** Checks that storage can be reached (for /api/health). */
export async function ping() {
  if (redis) await redis.get("santa:ping");
  else await getSettings();
}
