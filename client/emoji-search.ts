import type { EmojiRow } from "../shared/contracts";

/** The groups of the emoji standard, in the order of the iOS keyboard. The third is not used. */
export const GROUPS = [
  { number: 0, name: "groupSmileys", emoji: "😀" },
  { number: 1, name: "groupPeople", emoji: "🧑" },
  { number: 3, name: "groupNature", emoji: "🐻" },
  { number: 4, name: "groupFood", emoji: "🍔" },
  { number: 6, name: "groupActivities", emoji: "⚽️" },
  { number: 5, name: "groupTravel", emoji: "🚗" },
  { number: 7, name: "groupObjects", emoji: "💡" },
  { number: 8, name: "groupSymbols", emoji: "💠" },
  { number: 9, name: "groupFlags", emoji: "🏁" },
] as const;

/** How well a word of the search fits an emoji: its name counts more than its other words. */
function score([emoji, , en, ko, words]: EmojiRow, word: string): number {
  if (emoji === word) return 4;
  const names = `${en} ${ko}`.toLowerCase().split(" ");
  if (names.includes(word)) return 3;
  if (names.some((name) => name.startsWith(word))) return 2;
  const others = words.toLowerCase().split(" ");
  if (others.includes(word)) return 1.5;
  if (others.some((other) => other.startsWith(word))) return 1;
  // Korean words are often written together.
  return ko.includes(word) || words.includes(word) ? 0.5 : 0;
}

/** Emoji that fit all words of the search, in English or Korean, best first. */
export function searchEmoji(rows: EmojiRow[], query: string): string[] {
  const words = query.normalize("NFC").toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.flatMap((row) => {
    const scores = words.map((word) => score(row, word));
    if (scores.includes(0)) return [];
    return { emoji: row[0], total: scores.reduce((sum, value) => sum + value, 0) };
  });
  // Sorting keeps the order of equal ones.
  const emoji = found.sort((a, b) => b.total - a.total).map((row) => row.emoji);
  const typed = query.trim();
  // An emoji that the list lacks, for example with a skin tone. The host checks it again.
  return emoji.length === 0 && looksLikeEmoji(typed) ? [typed] : emoji;
}

function looksLikeEmoji(text: string): boolean {
  const code = text.codePointAt(0) ?? 0;
  // The range left out holds Chinese, Japanese and Korean characters.
  return text.length <= 40 && code >= 0x2190 && !(code >= 0x3000 && code <= 0xfaff);
}
