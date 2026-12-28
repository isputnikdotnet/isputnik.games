/** A throw between 0 and 1 that is always the same for the same airline, month and
 *  question: closing the page and trying again changes nothing. */
export function chance(seed: number, month: number, question: number): number {
  let mixed = (seed ^ Math.imul(month + 1, 0x9e3779b1) ^ Math.imul(question + 1, 0x85ebca6b)) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d);
  mixed = Math.imul(mixed ^ (mixed >>> 12), 0x297a2d39);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
}

export function seedOf(text: string): number {
  let seed = 2166136261;
  for (const letter of text) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return seed >>> 0;
}
