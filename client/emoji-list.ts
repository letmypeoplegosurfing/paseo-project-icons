import { useQuery } from "@tanstack/react-query";
import { type EmojiRow, emojiRpc } from "../shared/contracts";
import { plainEmoji } from "../shared/contrast";
import type { HostCalls } from "./hosts";

/** All emoji. The list is the same on each host. */
export const emojiQuery = ({ rpc }: HostCalls) => ({
  queryKey: ["emoji"],
  queryFn: async () => (await rpc(emojiRpc, {})).emoji,
  staleTime: Number.POSITIVE_INFINITY,
});

/** Returns a function that finds the main colours of an emoji. */
export function colorsIn(rows: EmojiRow[]): (emoji: string) => string | undefined {
  const colors = new Map(rows.map((row) => [plainEmoji(row[0]), row[5]]));
  return (emoji) => colors.get(plainEmoji(emoji));
}

export const useEmoji = (calls: HostCalls) => useQuery(emojiQuery(calls));
