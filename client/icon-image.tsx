import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useMemo } from "react";
import { Image, PixelRatio, Text, View } from "react-native";
import { drawRpc } from "../shared/contracts";
import type { Look } from "../shared/look";
import type { HostCalls } from "./hosts";
import { drawInApp } from "./web";

/** Asks the host for pictures. */
type DrawOnHost = (looks: Look[], size: number) => Promise<string[]>;

/** Collects the pictures that are needed at about the same time into one request. */
class Painter {
  private waiting = new Map<number, { look: Look; resolve(uri: string): void; reject(error: unknown): void }[]>();

  constructor(private readonly drawOnHost: DrawOnHost) {}

  paint(look: Look, size: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const group = this.waiting.get(size) ?? [];
      if (group.length === 0) {
        this.waiting.set(size, group);
        setTimeout(() => this.send(size), 10);
      }
      group.push({ look, resolve, reject });
    });
  }

  private send(size: number): void {
    const group = this.waiting.get(size) ?? [];
    this.waiting.delete(size);
    for (let start = 0; start < group.length; start += 60) {
      const part = group.slice(start, start + 60);
      this.drawOnHost(
        part.map(({ look }) => look),
        size,
      ).then(
        (uris) => part.forEach(({ resolve }, index) => resolve(uris[index])),
        (error) => part.forEach(({ reject }) => reject(error)),
      );
    }
  }
}

/** The painter of the host, or null if the host leaves drawing to the app. */
const PainterContext = createContext<Painter | null>(null);

/** All icons inside are drawn by this host, if it can. */
export function DrawnBy({ calls, children }: { calls: HostCalls; children: ReactNode }) {
  const painter = useMemo(
    () =>
      calls.draws ? new Painter(async (looks, size) => (await calls.rpc(drawRpc, { looks, size })).images) : null,
    [calls],
  );
  return <PainterContext.Provider value={painter}>{children}</PainterContext.Provider>;
}

/** Pictures in few sizes, so that they can be used again. */
function pictureSize(size: number): number {
  const pixels = size * PixelRatio.get();
  return pixels <= 64 ? 64 : pixels <= 128 ? 128 : 256;
}

/** An icon as it will look, drawn the same way as the final picture. */
export function IconImage({ look, size, label }: { look: Look; size: number; label?: string }) {
  const painter = useContext(PainterContext);
  const pixels = pictureSize(size);
  const { data } = useQuery({
    queryKey: ["icon", painter !== null, pixels, look.emoji, look.from, look.to],
    queryFn: () => painter?.paint(look, pixels) ?? drawInApp(look, pixels),
    staleTime: Number.POSITIVE_INFINITY,
    // Going back and forth between a few looks should not flicker.
    gcTime: 5 * 60_000,
  });
  if (data) {
    return <Image accessibilityLabel={label} source={{ uri: data }} style={{ width: size, height: size }} />;
  }
  // Until the picture is there, and on phones whose host cannot draw: the same from plain views.
  return (
    <View
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.22,
        backgroundColor: look.to,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Text allowFontScaling={false} style={{ fontSize: size * 0.56, lineHeight: size * 0.8 }}>
        {look.emoji}
      </Text>
    </View>
  );
}
