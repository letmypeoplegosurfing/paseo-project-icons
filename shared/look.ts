import { z } from "zod";

/** A background runs from one colour to another. */
export const backgroundSchema = z.object({
  /** The colour at the top. */
  from: z.string().regex(/^#[0-9A-F]{6}$/),
  /** The colour at the bottom. */
  to: z.string().regex(/^#[0-9A-F]{6}$/),
});

/** What an icon shows: an emoji on a background. */
export const lookSchema = backgroundSchema.extend({ emoji: z.string().min(1).max(40) });

export type Background = z.infer<typeof backgroundSchema>;
export type Look = z.infer<typeof lookSchema>;

/** The width of the emoji in relation to the icon. */
export const EMOJI_SCALE = 0.62;
/** The size of the stored picture. Paseo shows project icons at up to 40 points, so 3x is 120. */
export const ICON_SIZE = 256;

function channels(hex: string): number[] {
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
}

function toHex(values: number[]): string {
  return `#${values.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function mix(hex: string, target: number, amount: number): string {
  return toHex(channels(hex).map((value) => value + (target - value) * amount));
}

/** The slight gradient of an iOS icon: a little lighter at the top, a little darker below. */
export function shaded(hex: string): Background {
  return { from: mix(hex, 255, 0.16), to: mix(hex, 0, 0.06) };
}

function brightness(hex: string): number {
  const [r, g, b] = channels(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * The opacity of the thin line around the icon, and whether it is white. It keeps a white icon
 * visible on a light theme and a black one on a dark theme; other colours need none.
 */
export function edge({ from, to }: Background): { white: boolean; opacity: number } | null {
  const mean = (brightness(from) + brightness(to)) / 2;
  if (mean > 0.85) return { white: false, opacity: 0.16 };
  if (mean < 0.25) return { white: true, opacity: 0.2 };
  return null;
}

/**
 * The outline of an iOS icon as points between 0 and 1: straight sides, and corners that bend
 * gradually, unlike those of a rounded rectangle. Paseo shows a custom icon as it is, so the
 * corners are cut here.
 */
export function outline(): [number, number][] {
  // Together they match the corner radius of iOS, which is 22 % of the width.
  const cornerSize = 0.34;
  const exponent = 3.24;
  const steps = 24;
  const bend = (value: number) => cornerSize * (1 - value ** (2 / exponent));
  const corner = Array.from({ length: steps + 1 }, (_, index): [number, number] => {
    const angle = (index / steps) * (Math.PI / 2);
    // From the left side to the top.
    return [bend(Math.cos(angle)), bend(Math.sin(angle))];
  });
  const turn = ([x, y]: [number, number]): [number, number] => [1 - y, x];
  const corners = [corner];
  while (corners.length < 4) corners.push(corners.at(-1)!.map(turn));
  return corners.flat();
}
