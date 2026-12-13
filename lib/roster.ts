import { participants } from "@/lib/participants";
import { normalizeName } from "@/lib/draw";

export const normalizeCode = (code: string) =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, "");

const people = participants
  .map((p) => ({
    name: p.name.trim(),
    code: normalizeCode(p.code),
    note: p.note?.trim() ?? "",
  }))
  .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

/** Names in a fixed order; positions in this list identify people. */
export const roster = people.map((p) => p.name);
export const group = JSON.stringify(roster);

/** False when the organizer's list has duplicates or missing codes. */
export const valid =
  roster.length >= 2 &&
  people.every((p) => p.name && p.code.length >= 4) &&
  new Set(roster.map(normalizeName)).size === roster.length &&
  new Set(people.map((p) => p.code)).size === people.length;

export function findByCode(code: string) {
  const wanted = normalizeCode(code);
  if (!wanted) return null;
  const index = people.findIndex((p) => p.code === wanted);
  return index < 0
    ? null
    : { index, name: people[index].name, note: people[index].note };
}
