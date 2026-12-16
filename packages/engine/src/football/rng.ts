// Seeded randomness for the football world. Everything random in a world —
// its generation, every match, every end of season — draws from a generator
// seeded from the world's seed and where it is used, so the same seed and the
// same inputs always give the same world. Built on the platform's mulberry32
// step (random.ts), so a generator's state is one plain number.
import { randomStep } from "../random.js";

export class Rng {
  constructor(public state: number) {}

  /** A value in [0, 1). */
  next(): number {
    const [value, next] = randomStep(this.state);
    this.state = next;
    return value;
  }

  /** A whole number in [min, max]. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  /** An index chosen by weight; weights may be any non-negative numbers. */
  weighted(weights: readonly number[]): number {
    let total = 0;
    for (const w of weights) total += w;
    let roll = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i];
      if (roll < 0) return i;
    }
    return weights.length - 1;
  }

  /** Roughly normal (sum of three uniforms), mean 0, sd about 1. */
  normal(): number {
    return (this.next() + this.next() + this.next() - 1.5) * 2;
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
}

/** A seed for one use of a world's randomness: the world's seed mixed with
 *  labels and numbers (FNV-1a over their text, then one mulberry step). */
export function deriveSeed(seed: number, ...parts: (string | number)[]): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  const text = parts.join("|");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return randomStep(h)[1];
}

export function rngFor(seed: number, ...parts: (string | number)[]): Rng {
  return new Rng(deriveSeed(seed, ...parts));
}
