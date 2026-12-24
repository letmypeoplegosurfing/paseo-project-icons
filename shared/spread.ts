import { clearColors, middleOf } from "./contrast";
import type { Background } from "./look";
import { difference, type Lab } from "./oklab";
import { COLOR_NAMES, type Hue, hueOf, PALETTE } from "./palette";

/** The background of an icon, and where the project stands in the sidebar if that is known. */
export interface Placed {
  background: Background;
  place?: number;
}

/** A project that needs a background. */
export interface Open {
  /** The main colours of its emoji as in emoji.json, if known. */
  colors: string | undefined;
  /** Hues that suit it, best first. */
  hues: readonly Hue[];
  place?: number;
}

/** Backgrounds that differ this much are not in each other's way at all. */
const FAR = 0.4;
/** The higher, the more the most similar backgrounds count. */
const SHARPNESS = 8;
/** How much more the next project in the sidebar counts than one far away. */
const NEXT = 3;
/** A better hue or a clearer emoji decides only between backgrounds that are about as different. */
const HUE_COST = 0.02;
const CLEAR_COST = 0.05;
const MAX_ROUNDS = 12;

const OPTIONS = COLOR_NAMES.map((name) => ({ name, color: middleOf(PALETTE[name]) }));

interface Spot {
  color: Lab;
  place?: number;
}

/** How much two backgrounds are in each other's way. */
function crowding(one: Spot, other: Spot): number {
  const alike = Math.max(0, 1 - difference(one.color, other.color) / FAR) ** SHARPNESS;
  if (one.place === undefined || other.place === undefined) return alike;
  return alike * (1 + NEXT / Math.max(1, Math.abs(one.place - other.place)) ** 2);
}

/**
 * Picks backgrounds for several projects together, so that they differ from each other and from
 * those in use, above all next to each other. Every emoji stands out from its background.
 */
export function spread(open: Open[], inUse: Placed[]): Background[] {
  const used = inUse.map(({ background, place }): Spot => ({ color: middleOf(background), place }));
  const items = open.map(({ colors, hues, place }) => {
    const seen = new Map(colors ? clearColors(colors).map((one) => [one.name, one.seen]) : []);
    const options = OPTIONS.filter(({ name }) => !colors || seen.has(name)).map(({ name, color }) => {
      const rank = hues.includes(hueOf(name)) ? hues.indexOf(hueOf(name)) : hues.length + 1;
      const spot = { color, place };
      const cost =
        HUE_COST * rank +
        CLEAR_COST * (1 - (seen.get(name) ?? 1)) +
        used.reduce((sum, other) => sum + crowding(spot, other), 0);
      return { ...spot, name, cost };
    });
    return { options, choice: undefined as (typeof options)[number] | undefined };
  });

  /** Returns whether the choice is another one than before. */
  const choose = (item: (typeof items)[number]): boolean => {
    const others = items.flatMap((other) => (other !== item && other.choice ? [other.choice] : []));
    const costs = item.options.map(
      (option) => option.cost + others.reduce((sum, other) => sum + crowding(option, other), 0),
    );
    const before = item.choice;
    item.choice = item.options[costs.indexOf(Math.min(...costs))];
    return item.choice !== before;
  };

  // Those with the least choice go first. Then each looks again, now that it knows the others.
  for (const item of [...items].sort((a, b) => a.options.length - b.options.length)) choose(item);
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    if (!items.map(choose).includes(true)) break;
  }
  return items.map(({ choice }) => PALETTE[choice!.name]);
}
