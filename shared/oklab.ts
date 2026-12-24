/** A colour in OKLab, where equal distances look about equally different. */
export type Lab = [lightness: number, a: number, b: number];

/** `red`, `green` and `blue` are between 0 and 255. */
export function oklab([red, green, blue]: number[]): Lab {
  const [r, g, b] = [red, green, blue].map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Small icons are told apart by light and dark more than by colour, so colour counts less. */
const COLOR_WEIGHT = 0.7;

export function difference(one: Lab, other: Lab): number {
  return Math.hypot(one[0] - other[0], COLOR_WEIGHT * (one[1] - other[1]), COLOR_WEIGHT * (one[2] - other[2]));
}
