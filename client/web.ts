import { Platform } from "react-native";
import { edge, EMOJI_SCALE, type Look, outline } from "../shared/look";

// Drawing in browsers and in the desktop app. On phones it returns null.

/** The part of the browser's drawing functions that is used here. */
interface Context {
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  beginPath(): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  createLinearGradient(...line: number[]): { addColorStop(at: number, color: string): void };
  measureText(text: string): { actualBoundingBoxAscent: number; actualBoundingBoxDescent: number };
  fillText(text: string, x: number, y: number): void;
}

interface Canvas {
  width: number;
  height: number;
  getContext(kind: "2d"): Context | null;
  toDataURL(type: string): string;
}

const page =
  Platform.OS === "web"
    ? (globalThis as unknown as { document: { createElement(tag: "canvas"): Canvas } }).document
    : null;

/** Whether this device can draw icons. */
export const APP_DRAWS = page !== null;

/** Draws a look with the emoji font of this device, as a PNG data URI. */
export function drawInApp(look: Look, size: number): string | null {
  const canvas = page?.createElement("canvas");
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return null;
  canvas.width = size;
  canvas.height = size;
  context.beginPath();
  for (const [x, y] of outline()) context.lineTo(x * size, y * size);
  context.closePath();
  context.clip();
  const gradient = context.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, look.from);
  gradient.addColorStop(1, look.to);
  context.fillStyle = gradient;
  context.fill();
  const line = edge(look);
  if (line) {
    context.strokeStyle = `rgba(${line.white ? "255,255,255" : "0,0,0"},${line.opacity})`;
    context.lineWidth = size / 24;
    context.stroke();
  }
  context.font = `${size * EMOJI_SCALE}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#000";
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = context.measureText(look.emoji);
  context.fillText(look.emoji, size / 2, (size + above - below) / 2);
  return canvas.toDataURL("image/png");
}
