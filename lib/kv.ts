import { Redis as UpstashRedis } from "@upstash/redis";
import { createClient } from "redis";

/*
 * A tiny key-value layer over whichever Redis the Vercel project has:
 *  - Upstash over HTTPS: KV_REST_API_URL + KV_REST_API_TOKEN, or
 *    UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, with or without a
 *    custom prefix chosen when connecting the database (e.g. STORAGE_…).
 *  - Any Redis over TCP: REDIS_URL or KV_URL (redis:// or rediss://), also
 *    with or without a prefix. This covers the "Redis" Marketplace product.
 * Values are always stored as strings.
 */
export type KV = {
  kind: "upstash" | "redis";
  get(key: string): Promise<string | null>;
  /** SET; with nx, only when the key is missing. */
  set(key: string, value: string, nx?: boolean): Promise<void>;
  hgetall(key: string): Promise<Record<string, string>>;
  hset(key: string, field: string, value: string): Promise<void>;
  /** HSETNX: only when the field is missing. */
  hsetnx(key: string, field: string, value: string): Promise<void>;
  hdel(key: string, field: string): Promise<void>;
};

/**
 * HGETALL answers as a flat list [field, value, field, value, …] from
 * Upstash's REST API and most Redis clients, or as an object from others.
 * Either way, return { field: value }.
 */
export function toHash(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(v)) {
    for (let i = 0; i + 1 < v.length; i += 2)
      out[String(v[i])] = String(v[i + 1]);
  } else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) out[k] = String(x);
  }
  return out;
}

const env = process.env;
const names = Object.keys(env).sort((a, b) => a.length - b.length);

function findRest() {
  for (const name of names) {
    if (!/(KV_REST_API|REDIS_REST)_URL$/.test(name)) continue;
    const url = env[name];
    const token = env[name.replace(/URL$/, "TOKEN")];
    if (url && /^https?:\/\//.test(url) && token) return { url, token };
  }
  return null;
}

function findTcp() {
  for (const name of names) {
    if (!/(^|_)(REDIS|KV)_URL$/.test(name)) continue;
    const url = env[name];
    if (url && /^rediss?:\/\//.test(url)) return url;
  }
  return null;
}

function upstash(url: string, token: string): KV {
  const r = new UpstashRedis({ url, token, automaticDeserialization: false });
  return {
    kind: "upstash",
    get: (key) => r.get<string>(key),
    async set(key, value, nx) {
      if (nx) await r.set(key, value, { nx: true });
      else await r.set(key, value);
    },
    async hgetall(key) {
      return toHash(await r.hgetall(key));
    },
    async hset(key, field, value) {
      await r.hset(key, { [field]: value });
    },
    async hsetnx(key, field, value) {
      await r.hsetnx(key, field, value);
    },
    async hdel(key, field) {
      await r.hdel(key, field);
    },
  };
}

function tcp(url: string): KV {
  type Client = { sendCommand(args: string[]): Promise<unknown> };
  let ready: Promise<Client> | null = null;
  const client = () =>
    (ready ??= (async (): Promise<Client> => {
      const c = createClient({ url });
      c.on("error", (e) => console.error("Redis error:", e));
      await c.connect();
      return c;
    })().catch((e) => {
      ready = null; // try again on the next request
      throw e;
    }));
  const send = async (args: string[]) => (await client()).sendCommand(args);
  return {
    kind: "redis",
    async get(key) {
      const v = await send(["GET", key]);
      return v == null ? null : String(v);
    },
    async set(key, value, nx) {
      await send(nx ? ["SET", key, value, "NX"] : ["SET", key, value]);
    },
    async hgetall(key) {
      return toHash(await send(["HGETALL", key]));
    },
    async hset(key, field, value) {
      await send(["HSET", key, field, value]);
    },
    async hsetnx(key, field, value) {
      await send(["HSETNX", key, field, value]);
    },
    async hdel(key, field) {
      await send(["HDEL", key, field]);
    },
  };
}

const rest = findRest();
const tcpUrl = rest ? null : findTcp();

/** The connected Redis, or null when none is configured. */
export const kv: KV | null = rest
  ? upstash(rest.url, rest.token)
  : tcpUrl
    ? tcp(tcpUrl)
    : null;
