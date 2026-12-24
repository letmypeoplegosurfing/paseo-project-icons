// Writes server/emoji.json: the names, search words and main colours of all emoji.
// It holds text and numbers only. Pictures come from the font of the device that draws the icon.
// Needs a Mac, because the colours are measured on the emoji that a Mac draws.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { difference, oklab } from "../shared/oklab.ts";

const require = createRequire(import.meta.url);
const en = require("emojibase-data/en/data.json");
const ko = new Map(require("emojibase-data/ko/data.json").map((entry) => [entry.hexcode, entry]));

// Newer emoji show as an empty box on systems that are a few years old.
const NEWEST_VERSION = 15;
// Skin tones and hair, which have no picture of their own.
const COMPONENT_GROUP = 2;

/** Each emoji is drawn in a square of this many pixels. */
const SIZE = 40;
const COLUMNS = 40;
/** Pixels this close to the outside belong to the outline, about one pixel in the sidebar. */
const OUTLINE = 2.3;
/** The inside counts this much, compared with the outline. */
const INSIDE_WEIGHT = 0.25;
const MAX_COLORS = 5;

/** Runs in macOS's `osascript`. Draws all emoji into one picture and returns it uncompressed. */
const SCRIPT = `
ObjC.import("AppKit");
function run() {
  const input = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
  const { emoji, size, columns } = JSON.parse(
    ObjC.unwrap($.NSString.alloc.initWithDataEncoding(input, $.NSUTF8StringEncoding)),
  );
  const height = size * Math.ceil(emoji.length / columns);
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, size * columns, height, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0
  ).bitmapImageRepByRetaggingWithColorSpace($.NSColorSpace.sRGBColorSpace);
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  const style = $.NSMutableDictionary.alloc.init;
  style.setObjectForKey($.NSFont.fontWithNameSize("Apple Color Emoji", size * 0.75), $.NSFontAttributeName);
  emoji.forEach((one, index) => {
    const text = $(one);
    const box = text.sizeWithAttributes(style);
    const x = (index % columns) * size + (size - box.width) / 2;
    const y = height - (Math.floor(index / columns) + 1) * size + (size - box.height) / 2;
    text.drawAtPointWithAttributes($.NSMakePoint(x, y), style);
  });
  return ObjC.unwrap(rep.TIFFRepresentation.base64EncodedStringWithOptions(0));
}
`;
/** The pixels follow the header of the file, which has this length. */
const TIFF_HEADER = 8;

function drawAll(emoji) {
  const base64 = execFileSync("/usr/bin/osascript", ["-l", "JavaScript", "-e", SCRIPT], {
    input: JSON.stringify({ emoji, size: SIZE, columns: COLUMNS }),
    maxBuffer: 256 * 1024 * 1024,
  });
  return Buffer.from(base64.toString(), "base64").subarray(TIFF_HEADER);
}

/** The visible pixels of one emoji with their weights. */
function pixelsOf(sheet, index) {
  const start = Math.floor(index / COLUMNS) * SIZE * COLUMNS * SIZE + (index % COLUMNS) * SIZE;
  const at = (x, y) => (start + y * COLUMNS * SIZE + x) * 4;
  const alpha = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE ? 0 : sheet[at(x, y) + 3]);
  const isOutline = (x, y) => {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.hypot(dx, dy) <= OUTLINE && alpha(x + dx, y + dy) < 64) return true;
      }
    }
    return false;
  };
  const pixels = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (alpha(x, y) < 128) continue;
      const opacity = alpha(x, y) / 255;
      const rgb = [0, 1, 2].map((channel) => Math.min(255, sheet[at(x, y) + channel] / opacity));
      pixels.push({ rgb, lab: oklab(rgb), outline: isOutline(x, y) });
    }
  }
  const outline = pixels.filter((pixel) => pixel.outline).length;
  const inside = (INSIDE_WEIGHT * outline) / Math.max(1, pixels.length - outline);
  return pixels.map((pixel) => ({ ...pixel, weight: pixel.outline ? 1 : inside }));
}

/** Groups the pixels around a few colours (k-means). */
function mainColors(pixels) {
  const nearest = (centers, { lab }) => {
    const distances = centers.map((center) => difference(center.lab, lab));
    const distance = Math.min(...distances);
    return { distance, index: distances.indexOf(distance) };
  };
  let centers = [pixels[0]];
  while (centers.length < MAX_COLORS) {
    const errors = pixels.map((pixel) => pixel.weight * nearest(centers, pixel).distance ** 2);
    const worst = errors.reduce((best, error, index) => (error > errors[best] ? index : best), 0);
    if (errors[worst] === 0) break;
    centers.push(pixels[worst]);
  }
  for (let round = 0; round < 12; round += 1) {
    const groups = centers.map(() => []);
    for (const pixel of pixels) groups[nearest(centers, pixel).index].push(pixel);
    centers = groups
      .filter((group) => group.length > 0)
      .map((group) => {
        const weight = group.reduce((sum, pixel) => sum + pixel.weight, 0);
        const rgb = [0, 1, 2].map(
          (channel) => group.reduce((sum, pixel) => sum + pixel.weight * pixel.rgb[channel], 0) / weight,
        );
        return { rgb, lab: oklab(rgb), weight };
      });
  }
  return centers;
}

/** For each main colour red, green, blue and share, each as one hexadecimal digit. */
function encode(centers) {
  const total = centers.reduce((sum, { weight }) => sum + weight, 0);
  return centers
    .map(({ rgb, weight }) => [...rgb.map((value) => value / 255), weight / total])
    .map((values) => values.map((value) => Math.round(value * 15).toString(16)).join(""))
    .filter((digits) => !digits.endsWith("0"))
    .join("");
}

const entries = en
  .filter((e) => e.group !== undefined && e.group !== COMPONENT_GROUP && e.version <= NEWEST_VERSION)
  .sort((a, b) => a.order - b.order);
const sheet = drawAll(entries.map((e) => e.emoji));
const rows = entries.map((e, index) => {
  const korean = ko.get(e.hexcode);
  const words = [...(e.tags ?? []), ...(korean.tags ?? [])].join(" ");
  return [e.emoji, e.group, e.label, korean.label, words, encode(mainColors(pixelsOf(sheet, index)))];
});

const lines = rows.map((row) => JSON.stringify(row)).join(",\n");
writeFileSync(new URL("../server/emoji.json", import.meta.url), `[\n${lines}\n]\n`);
console.log(`${rows.length} emoji`);
