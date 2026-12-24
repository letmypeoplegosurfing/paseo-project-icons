import { type Background, shaded } from "./look";

/**
 * Warm autumn colours after gruvbox. Each hue runs from light to dark. They are spaced so that
 * any two can be told apart at the size of the sidebar.
 */
const COLORS = {
  red: { blush: "#ECA192", coral: "#FB4934", brick: "#BE1A1A", wine: "#641015" },
  orange: { apricot: "#FDC590", pumpkin: "#FE8019", terracotta: "#CC5210", sienna: "#7D3416" },
  yellow: { butter: "#FCEA8E", marigold: "#FABD2F", ochre: "#B98812", umber: "#735406" },
  olive: { pear: "#C7DB72", lime: "#AEB41A", moss: "#7A7A0E", ivy: "#424B0C" },
  green: { sage: "#A2CE9F", fern: "#76B573", pine: "#40855A", forest: "#0F3F30" },
  blue: { mist: "#BAD9DB", dustyTeal: "#7E9C96", petrol: "#156A80", slate: "#3D4C60" },
  purple: { petal: "#EFBAD2", dustyRose: "#CE7C97", plum: "#8B3870", aubergine: "#44204F" },
  brown: { cream: "#FEF9DE", camel: "#BC9C6E", cocoa: "#885F50", espresso: "#2A2019" },
} as const;

export type Hue = keyof typeof COLORS;
type NamesOf<Colors> = Colors extends unknown ? keyof Colors : never;
export type ColorName = NamesOf<(typeof COLORS)[Hue]>;

/** The names of each hue, from light to dark. */
export const HUES = Object.fromEntries(
  Object.entries(COLORS).map(([hue, colors]) => [hue, Object.keys(colors)]),
) as Record<Hue, ColorName[]>;
export const HUE_NAMES = Object.keys(HUES) as [Hue, ...Hue[]];

export const PALETTE = Object.fromEntries(
  Object.values(COLORS).flatMap((colors) =>
    Object.entries(colors).map(([name, hex]) => [name, shaded(hex)]),
  ),
) as Record<ColorName, Background>;
export const COLOR_NAMES = Object.keys(PALETTE) as ColorName[];

/** The colour of the palette that a background has. Undefined for all others. */
export function nameOf({ from, to }: Background): ColorName | undefined {
  return COLOR_NAMES.find((name) => PALETTE[name].from === from && PALETTE[name].to === to);
}

export function hueOf(name: ColorName): Hue {
  return HUE_NAMES.find((hue) => HUES[hue].includes(name))!;
}
