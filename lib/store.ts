import { promises as fs } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { shuffle } from "@/lib/draw";

/*
 * Draw results are kept in Upstash Redis when it is connected (on Vercel:
 * Storage tab → Upstash Redis, which adds the env vars below). Without it,
 * for local development, they go to data/draws.json.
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

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token =
  process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

if (!redis && process.env.VERCEL)
  console.error(
    "No Redis connected: draws can't be saved. Connect Upstash Redis in the Vercel project's Storage tab and redeploy.",
  );

const roundKey = (event: string) => `santa:${event}:round`;
const claimsKey = (event: string) => `santa:${event}:claims`;

/* ---------- Redis ---------- */

async function redisRound(event: string): Promise<Round | null> {
  const [plan, claims] = await Promise.all([
    redis!.get<Plan>(roundKey(event)),
    redis!.hgetall<Record<string, string>>(claimsKey(event)),
  ]);
  return plan ? { ...plan, claims: claims ?? {} } : null;
}

async function redisClaim(
  event: string,
  roster: string,
  size: number,
  giver: number,
) {
  await redis!.set(
    roundKey(event),
    { roster, assignments: shuffle(size) },
    { nx: true },
  );
  const plan = await redis!.get<Plan>(roundKey(event));
  if (!plan) throw Error("Round missing after create.");
  if (plan.roster === roster)
    await redis!.hsetnx(claimsKey(event), String(giver), new Date().toISOString());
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

async function read(): Promise<Record<string, Round>> {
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

function fileClaim(event: string, roster: string, size: number, giver: number) {
  return locked(async () => {
    const data = await read();
    const round = (data[event] ??= {
      roster,
      assignments: shuffle(size),
      claims: {},
    });
    if (round.roster === roster && !round.claims[giver]) {
      round.claims[giver] = new Date().toISOString();
      await write(data);
    }
    return { roster: round.roster, recipient: round.assignments[giver] };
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
) {
  return redis
    ? redisClaim(event, roster, size, giver)
    : fileClaim(event, roster, size, giver);
}
