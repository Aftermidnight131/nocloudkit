// Terning og mønt (ClassKit). Alle slag går gennem random.ts.
import { randomInt, randomIntBetween } from './random';

export const DICE_TYPES = [4, 6, 8, 10, 12, 20] as const;
export type DieSides = (typeof DICE_TYPES)[number];
export const MAX_DICE = 10;

export function rollDice(count: number, sides: DieSides): number[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_DICE) throw new RangeError(`Antal terninger: ${count}`);
  if (!DICE_TYPES.includes(sides)) throw new RangeError(`Terningtype: d${sides}`);
  return Array.from({ length: count }, () => randomIntBetween(1, sides));
}

export const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

export type CoinSide = 'heads' | 'tails';

export function flipCoin(): CoinSide {
  return randomInt(2) === 0 ? 'heads' : 'tails';
}
