import { exchangeId, participants } from "@/lib/participants";
import { normalizeName } from "@/lib/draw";
import { getSettings } from "@/lib/store";

export const normalizeCode = (code: string) =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, "");

const base = participants
  .map((p) => ({
    name: p.name.trim(),
    code: p.code.trim(),
    note: p.note?.trim() ?? "",
    admin: !!p.admin,
  }))
  .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

/** Names in a fixed order; positions in this list identify people. */
export const roster = base.map((p) => p.name);
export const group = JSON.stringify(roster);

/** False when the organizer's list has duplicate names. */
export const valid =
  roster.length >= 2 &&
  base.every((p) => p.name) &&
  new Set(roster.map(normalizeName)).size === roster.length;

/** Everyone with their current code (saved changes override the defaults). */
export async function getPeople() {
  const { codes } = await getSettings();
  return base.map((p) => ({ ...p, code: codes[p.name] ?? p.code }));
}

/** The round people are drawing in now. */
export async function currentEvent() {
  return (await getSettings()).event ?? exchangeId;
}

export async function findByCode(code: string) {
  const wanted = normalizeCode(code);
  if (wanted.length < 4) return null;
  const people = await getPeople();
  const index = people.findIndex((p) => normalizeCode(p.code) === wanted);
  if (index < 0) return null;
  const { name, note, admin } = people[index];
  return { index, name, note, admin };
}
