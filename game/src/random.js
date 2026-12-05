// Vela Reach — a tiny seeded random generator, so one seed always builds one Reach.

/** Mulberry32: a small deterministic PRNG. `seed` is any integer. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded generator. */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array with a seeded generator. */
export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
