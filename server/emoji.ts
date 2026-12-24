import type { EmojiRow } from "../shared/contracts";
import { plainEmoji } from "../shared/contrast";
import rows from "./emoji.json";
import { TOPICS } from "./topics";

/** All emoji. The words of the topics are search words too, so "invoice" finds the receipt. */
export const EMOJI = (rows as EmojiRow[]).map(([emoji, group, en, ko, words, colors]): EmojiRow => {
  const topics = TOPICS.filter((topic) => topic.emoji.includes(emoji));
  const more = topics.flatMap((topic) => [...topic.en, ...topic.ko]);
  return [emoji, group, en, ko, [words, ...more].join(" "), colors];
});

const COLORS = new Map(EMOJI.map((row) => [plainEmoji(row[0]), row[5]]));

/** The main colours of an emoji. Undefined for the few that the list lacks. */
export function colorsOf(emoji: string): string | undefined {
  return COLORS.get(plainEmoji(emoji));
}

const segmenter = new Intl.Segmenter();

/** Whether a text is exactly one emoji. */
export function isEmoji(text: string): boolean {
  if ([...segmenter.segment(text)].length !== 1) return false;
  // Pictures, flags, and keycaps such as 1️⃣. A picture that is text by default needs U+FE0F.
  return (
    /^\p{Emoji_Presentation}/u.test(text) ||
    /^\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F]/u.test(text) ||
    /^[0-9#*]\uFE0F?\u20E3$/u.test(text)
  );
}
