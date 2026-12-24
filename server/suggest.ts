import { createHash } from "node:crypto";
import type { Look } from "../shared/look";
import { type Hue, HUE_NAMES } from "../shared/palette";
import { type Placed, spread } from "../shared/spread";
import { colorsOf, EMOJI } from "./emoji";
import type { Facts } from "./facts";
import { NEUTRAL, TECHNOLOGIES, TOPICS } from "./topics";

export interface Candidate {
  emoji: string;
  /** Hues that suit it, best first. */
  hues: Hue[];
  /** The word that led here. Null for neutral emoji. */
  matched: string | null;
}

const KIND_WEIGHT = { subject: 1, activity: 0.62, form: 0.36 } as const;
/** The name of an emoji, such as "octopus", says something only if no topic does. */
const EMOJI_NAME_WEIGHT = 0.5;
const TECHNOLOGY_WEIGHT = 0.12;
/** Later words count a little more: a "space shooter" is a shooter, a "고객 설문조사" a survey. */
const LATER_WORD_BONUS = 0.05;
const MAX_OTHERS = 8;

/** Lower case, and without the ending of a plural. Topics go through this too. */
function stem(word: string): string {
  const lower = word.toLowerCase();
  if (lower === "news") return lower;
  if (lower.length > 4 && lower.endsWith("ies")) return `${lower.slice(0, -3)}y`;
  if (lower.length > 3 && lower.endsWith("s") && !lower.endsWith("ss")) return lower.slice(0, -1);
  return lower;
}

const HANGUL = /[가-힣]/;

/** Splits names such as `mySales-report_2026` and texts into words. */
function wordsOf(text: string): string[] {
  return (
    text
      .normalize("NFC")
      .replace(/([\p{Ll}\d])(\p{Lu})/gu, "$1 $2")
      // Korean and Latin letters often touch, as in `AI챗봇`.
      .replace(/([가-힣])([A-Za-z])/g, "$1 $2")
      .replace(/([A-Za-z])([가-힣])/g, "$1 $2")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

interface Term {
  topic: number;
  words: string[];
}

const ENGLISH = new Map<string, Term[]>();
const KOREAN = new Map<string, number>();
TOPICS.forEach((topic, index) => {
  for (const phrase of topic.en) {
    const words = wordsOf(phrase).map(stem);
    const known = ENGLISH.get(words[0]) ?? [];
    ENGLISH.set(words[0], [...known, { topic: index, words }]);
  }
  for (const word of topic.ko) if (!KOREAN.has(word)) KOREAN.set(word, index);
});
const LONGEST_KOREAN = Math.max(...[...KOREAN.keys()].map((word) => word.length));

/** Names of emoji that are one word. The first emoji with a name keeps it. */
const EMOJI_NAMES = new Map<string, string>();
for (const [emoji, , english, korean] of EMOJI) {
  for (const name of [english.toLowerCase(), korean]) {
    if (!/\s/.test(name) && !EMOJI_NAMES.has(name)) EMOJI_NAMES.set(name, emoji);
  }
}

interface Hit {
  topic: number;
  word: string;
  /** How sure the match is. 1 for a whole word. */
  certainty: number;
}

function englishHits(words: string[]): Hit[] {
  const stems = words.map(stem);
  const hits: Hit[] = [];
  for (let at = 0; at < stems.length; ) {
    const matches = (ENGLISH.get(stems[at]) ?? []).filter((term) =>
      term.words.every((word, offset) => stems[at + offset] === word),
    );
    const length = Math.max(1, ...matches.map((term) => term.words.length));
    // "machine learning" is meant as a whole, not as "learning".
    for (const term of matches.filter(({ words: { length: own } }) => own === length)) {
      hits.push({ topic: term.topic, word: words.slice(at, at + length).join(" "), certainty: 1 });
    }
    if (matches.length === 0) hits.push(...compoundHits(words[at], stems[at]));
    at += length;
  }
  return hits;
}

/** Finds topics in words that were joined, such as `weatherapp`. */
function compoundHits(word: string, stemmed: string): Hit[] {
  const hits: Hit[] = [];
  // Short words are often not compounds: a carpet has nothing to do with a car or a pet.
  if (stemmed.length < 8) return hits;
  for (let split = 3; split <= stemmed.length - 3; split += 1) {
    const [head, tail] = [stemmed.slice(0, split), stem(stemmed.slice(split))];
    const single = (part: string) => (ENGLISH.get(part) ?? []).filter((term) => term.words.length === 1);
    const [heads, tails] = [single(head), single(tail)];
    if (heads.length === 0 || tails.length === 0) continue;
    for (const term of [...heads, ...tails]) hits.push({ topic: term.topic, word, certainty: 0.8 });
  }
  return hits;
}

/** Korean words are written together, so topics are looked for inside them, the longest first. */
function koreanHits(word: string): Hit[] {
  const hits: Hit[] = [];
  for (let at = 0; at < word.length; ) {
    let length = Math.min(LONGEST_KOREAN, word.length - at);
    while (length > 1 && !KOREAN.has(word.slice(at, at + length))) length -= 1;
    if (length > 1) {
      const found = word.slice(at, at + length);
      hits.push({ topic: KOREAN.get(found)!, word: found, certainty: 1 });
    }
    at += length;
  }
  return hits;
}

function hitsIn(text: string): Hit[] {
  const words = wordsOf(text);
  const korean = words.filter((word) => HANGUL.test(word)).flatMap(koreanHits);
  // Korean words stay in the list as gaps, so that no English phrase reaches across them.
  return [...englishHits(words), ...korean];
}

/** Everything that fits a project, best first. Never empty. */
export function candidatesFor(facts: Facts): Candidate[] {
  const texts: [string, number][] = [
    [facts.name, 10],
    [facts.folder, 9],
    [facts.title, 6],
    [facts.description, 5],
    [facts.keywords.join(" "), 4],
  ];
  const scores = new Map<number, { score: number; word: string }>();
  for (const [text, weight] of texts) {
    // Within one text a topic counts once. Repeating a word does not make it more important.
    const best = new Map<number, Hit>();
    hitsIn(text).forEach((hit, position) => {
      const certainty = hit.certainty * (1 + LATER_WORD_BONUS * Math.min(position, 4));
      if (certainty > (best.get(hit.topic)?.certainty ?? 0)) best.set(hit.topic, { ...hit, certainty });
    });
    for (const [topic, hit] of best) {
      const score = weight * hit.certainty * KIND_WEIGHT[TOPICS[topic].kind];
      const known = scores.get(topic);
      scores.set(topic, { score: (known?.score ?? 0) + score, word: known?.word ?? hit.word });
    }
  }

  const ranked = [...scores]
    .sort(([a, left], [b, right]) => right.score - left.score || a - b)
    .map(([topic, { score, word }]) => {
      const { emoji, hues } = TOPICS[topic];
      return { score, options: emoji.map((one): Candidate => ({ emoji: one, hues, matched: word })) };
    });
  const named = [facts.name, facts.folder, facts.title].flatMap(wordsOf).flatMap((word) => {
    const emoji = EMOJI_NAMES.get(word.toLowerCase()) ?? EMOJI_NAMES.get(stem(word));
    return emoji ? [{ emoji, hues: neutralHues(emoji), matched: word }] : [];
  });
  if (named.length > 0) ranked.push({ score: 10 * EMOJI_NAME_WEIGHT, options: named });
  facts.technologies.slice(0, 2).forEach((technology, index) => {
    const { emoji, hues } = TECHNOLOGIES[technology];
    ranked.push({
      score: 10 * TECHNOLOGY_WEIGHT - index * 0.1,
      options: emoji.map((one) => ({ emoji: one, hues, matched: technology })),
    });
  });
  ranked.sort((a, b) => b.score - a.score);

  const seed = hash(facts.folder || facts.name);
  const neutral = NEUTRAL.map((_, index): Candidate => {
    const emoji = NEUTRAL[(seed + index) % NEUTRAL.length];
    return { emoji, hues: neutralHues(emoji), matched: null };
  });

  const seen = new Set<string>();
  return [...ranked.flatMap(({ options }) => options), ...neutral].filter(({ emoji }) => {
    if (seen.has(emoji)) return false;
    seen.add(emoji);
    return true;
  });
}

function hash(text: string): number {
  return createHash("sha256").update(text).digest().readUInt32BE(0);
}

/** For emoji of no topic: all hues, in an order that is always the same for an emoji. */
function neutralHues(emoji: string): Hue[] {
  const start = hash(emoji) % HUE_NAMES.length;
  return [...HUE_NAMES.slice(start), ...HUE_NAMES.slice(0, start)];
}

/** The hues that suit an emoji in this project. */
export function huesFor(emoji: string, candidates: Candidate[]): Hue[] {
  return candidates.find((candidate) => candidate.emoji === emoji)?.hues ?? neutralHues(emoji);
}

/** Picks the best candidate whose emoji no other project has, or else the best one. */
export function pickEmoji(candidates: Candidate[], taken: Set<string>): Candidate {
  const fitting = candidates.filter(({ matched }) => matched !== null);
  const free = ({ emoji }: Candidate) => !taken.has(emoji);
  return fitting.find(free) ?? fitting[0] ?? candidates.find(free) ?? candidates[0];
}

export interface Wanted {
  emoji: string;
  hues: Hue[];
  place?: number;
}

/** Gives emoji backgrounds that differ from each other and from those in use. */
export function paint(wanted: Wanted[], inUse: Placed[]): Look[] {
  const open = wanted.map(({ emoji, hues, place }) => ({ colors: colorsOf(emoji), hues, place }));
  return spread(open, inUse).map((background, index) => ({ emoji: wanted[index].emoji, ...background }));
}

/** Looks with the other emoji that fit a project, best first. */
export function otherLooks(candidates: Candidate[], look: Look, inUse: Placed[]): Look[] {
  const others = candidates.filter(({ emoji }) => emoji !== look.emoji).slice(0, MAX_OTHERS);
  return paint(others, inUse);
}
