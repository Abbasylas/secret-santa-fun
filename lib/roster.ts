import { exchangeId, participants } from "@/lib/participants";
import { normalizeName } from "@/lib/draw";
import { getSettings } from "@/lib/store";

/**
 * Codes are compared ignoring case, spaces, punctuation and accents, and may
 * use letters and numbers in any language (for example Arabic).
 */
export const normalizeCode = (code: string) =>
  code
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

/** How many letters and numbers a code has once normalized. */
export const codeLength = (code: string) => [...normalizeCode(code)].length;

export type Person = {
  name: string;
  code: string;
  note: string;
  admin: boolean;
  /** Added from the organizer panel (can be removed there). */
  added: boolean;
  /** Names this person may draw; empty means anyone. */
  only: string[];
};

const base: Person[] = participants.map((p) => ({
  name: p.name.trim(),
  code: p.code.trim(),
  note: p.note?.trim() ?? "",
  admin: !!p.admin,
  added: false,
  only: (p.only ?? []).map(normalizeName),
}));

export const isBaseName = (name: string) =>
  base.some((p) => normalizeName(p.name) === normalizeName(name));

const byName = (a: Person, b: Person) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

/**
 * Everyone in a fixed order (positions identify people in a round): the
 * people in lib/participants.ts plus those the organizer added, with codes
 * changed from the organizer panel taking the place of the defaults.
 */
export async function getPeople(): Promise<Person[]> {
  const { codes, extra } = await getSettings();
  const added: Person[] = Object.entries(extra)
    .filter(([name]) => !isBaseName(name))
    .map(([name, note]) => ({
      name,
      code: codes[name] ?? "",
      note,
      admin: false,
      added: true,
      only: [],
    }));
  return [...base, ...added]
    .map((p) => ({ ...p, code: codes[p.name] ?? p.code }))
    .sort(byName);
}

/** The list a round is drawn for, and whether it can be drawn at all. */
export async function getRoster() {
  const people = await getPeople();
  const roster = people.map((p) => p.name);
  /** Whether giver may be matched with recipient (positions in roster). */
  const allowed = (giver: number, recipient: number) => {
    const only = people[giver].only;
    return !only.length || only.includes(normalizeName(roster[recipient]));
  };
  const valid =
    people.every((_, g) => people.some((_, r) => r !== g && allowed(g, r))) &&
    roster.length >= 2 &&
    people.every((p) => p.name && codeLength(p.code) >= 4) &&
    new Set(roster.map(normalizeName)).size === roster.length &&
    new Set(people.map((p) => normalizeCode(p.code))).size === people.length;
  return { people, roster, group: JSON.stringify(roster), valid, allowed };
}

/** The round people are drawing in now. */
export async function currentEvent() {
  return (await getSettings()).event ?? exchangeId;
}

export async function findByCode(code: string) {
  const wanted = normalizeCode(code);
  if ([...wanted].length < 4) return null;
  const people = await getPeople();
  const index = people.findIndex((p) => normalizeCode(p.code) === wanted);
  if (index < 0) return null;
  const { name, note, admin } = people[index];
  return { index, name, note, admin };
}
