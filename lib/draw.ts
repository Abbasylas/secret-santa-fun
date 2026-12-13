export const normalizeName = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();

function below(n: number) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const random = new Uint32Array(1);
  do {
    crypto.getRandomValues(random);
  } while (random[0] >= limit);
  return random[0] % n;
}

// Rejection sampling keeps all derangements equally likely, including
// reciprocal gifts. Reserving the whole round avoids a stranded final player.
export function shuffle(size: number) {
  if (!Number.isSafeInteger(size) || size < 2)
    throw Error("At least two people are needed.");
  let order: number[];
  do {
    order = Array.from({ length: size }, (_, i) => i);
    for (let i = size - 1; i > 0; i--) {
      const j = below(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
  } while (order.some((id, i) => i === id));
  return order;
}
