/**
 * A number from 0 to 1 that depends only on the seed and a name for the question.
 * Taking one defensive action out of a run therefore never changes the luck of the rest.
 */
export function roll(seed: number, name: string): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507);
  h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const pick = <T>(list: T[], seed: number, name: string): T => list[Math.floor(roll(seed, name) * list.length)];
