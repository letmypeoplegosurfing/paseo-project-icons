import { type PluginScreenProps, useTranslation } from "@getpaseo/plugin/client";
import { Modal, ScrollView } from "@getpaseo/plugin/client/ui";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { isClear } from "../shared/contrast";
import type { Look } from "../shared/look";
import { type ColorName, PALETTE } from "../shared/palette";
import { BackgroundPicker, easyColors } from "./background-picker";
import { Button } from "./button";
import { colorsIn, useEmoji } from "./emoji-list";
import { EmojiPicker } from "./emoji-picker";
import type { HostCalls } from "./hosts";
import { IconImage } from "./icon-image";
import { messages } from "./messages";
import type { Change, HostProject } from "./use-icons";

const SAMPLES = [
  { background: "#FFFFFF", text: "#27272A" },
  { background: "#18181B", text: "#D4D4D8" },
];

/** How many clearer backgrounds are offered. */
const MAX_OFFERS = 5;

const sameLook = (a: Look, b: Look | null) => a.emoji === b?.emoji && a.from === b.from && a.to === b.to;

export function Editor({
  theme,
  layout,
  project,
  calls,
  used,
  canDraw,
  busy,
  onChange,
  onClose,
}: Pick<PluginScreenProps, "theme" | "layout"> & {
  project: HostProject;
  calls: HostCalls;
  /** The colours that other projects have. */
  used: ReadonlySet<ColorName | undefined>;
  canDraw: boolean;
  busy: boolean;
  /** Resolves with false if it did not work. */
  onChange(change: Change): Promise<boolean>;
  onClose(): void;
}) {
  const { t } = useTranslation(messages);
  const [look, setLook] = useState(project.look ?? project.suggestion.look);
  const [tab, setTab] = useState<"emoji" | "background">("emoji");
  const { data: emojiRows } = useEmoji(calls);
  const colorsOf = useMemo(() => colorsIn(emojiRows ?? []), [emojiRows]);
  const colors = colorsOf(look.emoji);
  const isHardToSee = colors !== undefined && !isClear(colors, look);
  const offers = isHardToSee
    ? easyColors(colors, used)
        .slice(0, MAX_OFFERS)
        .map((name) => ({ emoji: look.emoji, ...PALETTE[name] }))
    : [project.suggestion.look, ...project.suggestion.others];

  const change = async (wanted: Change) => {
    if (await onChange(wanted)) onClose();
  };

  return (
    <Modal title={project.name} open onOpenChange={(open) => !open && onClose()}>
      <Modal.Content
        scrollable={false}
        contentContainerStyle={{ flex: 1, minHeight: 0, padding: layout.compact ? 14 : 20, gap: layout.compact ? 10 : 12 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, flexShrink: 0 }}>
          <IconImage look={look} size={layout.compact ? 68 : 88} label={t("preview")} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            {SAMPLES.map(({ background, text }) => (
              <View
                key={background}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  height: layout.compact ? 31 : 36,
                  paddingHorizontal: 10,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: background,
                }}
              >
                {/* The size in the sidebar, and a larger one. */}
                <IconImage look={look} size={16} />
                <Text numberOfLines={1} style={{ flex: 1, color: text, fontSize: theme.fontSize?.base ?? 14 }}>
                  {project.name}
                </Text>
                <IconImage look={look} size={24} />
              </View>
            ))}
          </View>
        </View>
        {/* Suggestions or, if the emoji is lost on its background, the same emoji on clearer ones. */}
        <ScrollView
          key={String(isHardToSee)}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={{ alignItems: "center" }}
        >
          {isHardToSee && (
            <Text
              numberOfLines={2}
              style={{
                maxWidth: 120,
                marginRight: 6,
                color: theme.colors.statusWarning,
                fontSize: theme.fontSize?.sm ?? 12,
              }}
            >
              {t("hardToSee")}
            </Text>
          )}
          {offers.map((offer) => (
            <Pressable
              key={`${offer.emoji}${offer.from}${offer.to}`}
              accessibilityRole="button"
              accessibilityLabel={`${t("suggestion")}: ${offer.emoji}`}
              accessibilityState={{ selected: sameLook(offer, look) }}
              onPress={() => setLook(offer)}
              style={{
                padding: 3,
                marginRight: 4,
                borderRadius: 13,
                borderWidth: 2,
                borderColor: sameLook(offer, look) ? theme.colors.foreground : "transparent",
              }}
            >
              <IconImage look={offer} size={36} />
            </Pressable>
          ))}
        </ScrollView>
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: "row",
            flexShrink: 0,
            padding: 3,
            borderRadius: 9,
            backgroundColor: theme.colors.surface2,
          }}
        >
          {(["emoji", "background"] as const).map((name) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === name }}
              onPress={() => setTab(name)}
              style={{
                flex: 1,
                height: 30,
                borderRadius: 7,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: tab === name ? theme.colors.surface0 : undefined,
              }}
            >
              <Text style={{ color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14 }}>
                {t(name)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flex: 1, minHeight: 0 }}>
          {tab === "emoji" ? (
            <EmojiPicker
              theme={theme}
              calls={calls}
              value={look.emoji}
              onChange={(emoji) => setLook({ ...look, emoji })}
            />
          ) : (
            <BackgroundPicker
              theme={theme}
              look={look}
              colors={colors}
              used={used}
              onChange={(background) => setLook({ ...look, ...background })}
            />
          )}
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: 8,
            flexShrink: 0,
          }}
        >
          {project.canUndo && (
            <Button
              theme={theme}
              label={t("undo")}
              disabled={busy}
              onPress={() => void change({ kind: "undo", projects: [project] })}
            />
          )}
          {project.icon === "custom" && (
            <Button
              theme={theme}
              label={t("automatic")}
              disabled={busy}
              onPress={() => void change({ kind: "automatic", projects: [project] })}
            />
          )}
          <Button
            theme={theme}
            primary
            label={t("apply")}
            disabled={busy || !canDraw || sameLook(look, project.look)}
            onPress={() => void change({ kind: "apply", items: [{ project, look }] })}
          />
        </View>
      </Modal.Content>
    </Modal>
  );
}
