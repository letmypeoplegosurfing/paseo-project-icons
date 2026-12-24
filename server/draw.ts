import { execFile } from "node:child_process";
import { edge, EMOJI_SCALE, type Look, outline } from "../shared/look";

/** A Mac draws icons with its own emoji font. Other hosts leave it to the app. */
export const HOST_DRAWS = process.platform === "darwin";

const TIMEOUT_MS = 20_000;
const MAX_CACHED = 400;

/**
 * Runs in macOS's `osascript`, not in Node. `$` is its bridge to the drawing functions of macOS.
 * Texts go through `NSString`, because the bridge cannot create attributed strings.
 */
const SCRIPT = `
ObjC.import("AppKit");
function color(hex, alpha) {
  const part = (at) => parseInt(hex.slice(at, at + 2), 16) / 255;
  return $.NSColor.colorWithSRGBRedGreenBlueAlpha(part(1), part(3), part(5), alpha);
}
function draw(look, size, points, scale) {
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, size, size, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0
  ).bitmapImageRepByRetaggingWithColorSpace($.NSColorSpace.sRGBColorSpace);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  const path = $.NSBezierPath.bezierPath;
  points.forEach(([x, y], index) => {
    const point = $.NSMakePoint(x * size, (1 - y) * size);
    index === 0 ? path.moveToPoint(point) : path.lineToPoint(point);
  });
  path.closePath;
  path.addClip;
  const colors = $.NSMutableArray.alloc.init;
  colors.addObject(color(look.from, 1));
  colors.addObject(color(look.to, 1));
  $.NSGradient.alloc.initWithColors(colors).drawInBezierPathAngle(path, -90);
  if (look.edge) {
    color(look.edge.white ? "#FFFFFF" : "#000000", look.edge.opacity).setStroke;
    path.lineWidth = size / 24;
    path.stroke;
  }
  const style = $.NSMutableDictionary.alloc.init;
  style.setObjectForKey($.NSFont.fontWithNameSize("Apple Color Emoji", size * scale), $.NSFontAttributeName);
  const text = $(look.emoji);
  const box = text.sizeWithAttributes(style);
  text.drawAtPointWithAttributes($.NSMakePoint((size - box.width) / 2, (size - box.height) / 2), style);
  $.NSGraphicsContext.restoreGraphicsState;
  const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $.NSDictionary.dictionary);
  return ObjC.unwrap(png.base64EncodedStringWithOptions(0));
}
function run() {
  const input = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
  const text = $.NSString.alloc.initWithDataEncoding(input, $.NSUTF8StringEncoding);
  const { looks, size, points, scale } = JSON.parse(ObjC.unwrap(text));
  return JSON.stringify(looks.map((look) => draw(look, size, points, scale)));
}
`;

function runScript(input: unknown): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "/usr/bin/osascript",
      ["-l", "JavaScript", "-e", SCRIPT],
      { timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) reject(new Error(`macOS could not draw the icon. ${stderr.trim()}`.trim()));
        else resolve(JSON.parse(stdout) as string[]);
      },
    );
    // A child that ends early closes its input. Its error arrives in the callback.
    child.stdin?.on("error", () => {});
    child.stdin?.end(JSON.stringify(input));
  });
}

const cache = new Map<string, string>();

/** Draws looks as base64 PNG. Only on hosts where `HOST_DRAWS` is true. */
export async function draw(looks: Look[], size: number): Promise<string[]> {
  if (!HOST_DRAWS) throw new Error("Only a Mac can draw icons on the host.");
  const key = (look: Look) => `${size} ${look.emoji} ${look.from} ${look.to}`;
  const missing = [...new Map(looks.filter((look) => !cache.has(key(look))).map((look) => [key(look), look])).values()];
  const drawn = new Map<string, string>();
  if (missing.length > 0) {
    const input = missing.map((look) => ({ ...look, edge: edge(look) }));
    const pictures = await runScript({ looks: input, size, points: outline(), scale: EMOJI_SCALE });
    missing.forEach((look, index) => drawn.set(key(look), pictures[index]));
  }
  const result = looks.map((look) => drawn.get(key(look)) ?? cache.get(key(look))!);
  for (const [name, picture] of drawn) cache.set(name, picture);
  for (const name of cache.keys()) {
    if (cache.size <= MAX_CACHED) break;
    cache.delete(name);
  }
  return result;
}
