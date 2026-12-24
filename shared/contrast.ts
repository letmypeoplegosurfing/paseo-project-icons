import type { Background } from "./look";
import { difference, type Lab, oklab } from "./oklab";
import { COLOR_NAMES, type ColorName, PALETTE } from "./palette";

/** A difference that is easy to see. More makes nothing clearer. */
const PLENTY = 0.3;
/** The visibility from which an emoji stands out at the size of the sidebar. */
export const CLEAR = 0.55;

/** The colour halfway down a background. */
export function middleOf({ from, to }: Background): Lab {
  const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const bottom = channels(to);
  return oklab(channels(from).map((value, index) => (value + bottom[index]) / 2));
}

/**
 * How well an emoji stands out from a background, from 0 to 1. `colors` are its main colours as
 * in emoji.json. Only the half that is hardest to see counts: a black barbell does not help if
 * the yellow person who lifts it disappears.
 */
export function visibility(colors: string, background: Background): number {
  const middle = middleOf(background);
  const parts = (colors.match(/.{4}/g) ?? [])
    .map((part) => {
      const [red, green, blue, share] = [...part].map((digit) => Number.parseInt(digit, 16));
      return { share, seen: Math.min(1, difference(oklab([red * 17, green * 17, blue * 17]), middle) / PLENTY) };
    })
    .sort((a, b) => a.seen - b.seen);
  const half = parts.reduce((sum, { share }) => sum + share, 0) / 2;
  let left = half;
  let total = 0;
  for (const { share, seen } of parts) {
    const counted = Math.min(share, left);
    total += counted * seen;
    left -= counted;
  }
  return total / half;
}

/** The colours of the palette on which an emoji stands out, the clearest first. Never empty. */
export function clearColors(colors: string): { name: ColorName; seen: number }[] {
  const all = COLOR_NAMES.map((name) => ({ name, seen: visibility(colors, PALETTE[name]) }));
  all.sort((a, b) => b.seen - a.seen);
  return all.filter(({ seen }) => seen >= limit(all[0].seen));
}

export function isClear(colors: string, background: Background): boolean {
  return visibility(colors, background) >= limit(clearColors(colors)[0].seen);
}

/** A few emoji with many colours stand out nowhere. For them, close to their best is enough. */
function limit(best: number): number {
  return Math.min(CLEAR, best * 0.95);
}

/** The key of an emoji in the list of colours: without its skin tone, which the list lacks. */
export function plainEmoji(emoji: string): string {
  return emoji.replace(/\uFE0F|\uD83C[\uDFFB-\uDFFF]/g, "");
}
