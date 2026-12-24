import type { PluginTheme } from "@getpaseo/plugin";
import { useTranslation } from "@getpaseo/plugin/client";
import { Icon, ScrollView, TextInput } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { clearColors } from "../shared/contrast";
import { type Background, type Look, shaded } from "../shared/look";
import { COLOR_NAMES, type ColorName, HUE_NAMES, HUES, hueOf, nameOf, PALETTE } from "../shared/palette";
import { IconImage } from "./icon-image";
import { messages } from "./messages";

const COLUMNS = HUE_NAMES.length;
/** Each column of the grid is a hue, from light to dark. */
const GRID = HUES.red.flatMap((_, shade) => HUE_NAMES.map((hue) => HUES[hue][shade]));
const MAX_CELL = 50;

/** The clearest colour of each hue for an emoji, if possible one that no other project has. */
export function easyColors(colors: string, used: ReadonlySet<ColorName | undefined>): ColorName[] {
  const names = clearColors(colors).map(({ name }) => name);
  const freeFirst = [...names.filter((name) => !used.has(name)), ...names.filter((name) => used.has(name))];
  return freeFirst.filter((name, index) => freeFirst.findIndex((other) => hueOf(other) === hueOf(name)) === index);
}

/** `#abc`, `abcdef` and the like as `#RRGGBB`. Null if it is no colour. */
function parseHex(text: string): string | null {
  const digits = text.trim().replace(/^#/, "").toUpperCase();
  if (/^[0-9A-F]{6}$/.test(digits)) return `#${digits}`;
  if (/^[0-9A-F]{3}$/.test(digits)) return `#${[...digits].map((digit) => digit + digit).join("")}`;
  return null;
}

export function BackgroundPicker({
  theme,
  look,
  colors,
  used,
  onChange,
}: {
  theme: PluginTheme;
  look: Look;
  /** The main colours of the emoji, if known. */
  colors: string | undefined;
  /** The colours that other projects have. */
  used: ReadonlySet<ColorName | undefined>;
  onChange(background: Background): void;
}) {
  const { t } = useTranslation(messages);
  const [width, setWidth] = useState(0);
  const [isOwnOpen, setOwnOpen] = useState(false);
  const cell = Math.min(MAX_CELL, Math.floor(width / COLUMNS));
  const selected = nameOf(look);
  const muted = { color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 12 };
  const dot = (
    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: theme.colors.foregroundMuted }} />
  );

  const grid = (names: ColorName[]) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", width: cell * COLUMNS }}>
      {names.map((name) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityLabel={used.has(name) ? `${t(`color_${name}`)}, ${t("usedElsewhere")}` : t(`color_${name}`)}
          accessibilityState={{ selected: name === selected }}
          onPress={() => onChange(PALETTE[name])}
          style={{ width: cell, height: cell + 6, alignItems: "center", gap: 1 }}
        >
          <View
            style={{
              padding: 2,
              borderRadius: cell * 0.28,
              borderWidth: 2,
              borderColor: name === selected ? theme.colors.foreground : "transparent",
            }}
          >
            <IconImage look={{ emoji: look.emoji, ...PALETTE[name] }} size={cell - 10} />
          </View>
          {used.has(name) && dot}
        </Pressable>
      ))}
    </View>
  );
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 8 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: 8 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {colors && <Text style={muted}>{t("easyToSee")}</Text>}
        {colors && width > 0 && grid(easyColors(colors, used))}
        <Text style={muted}>
          {t("allColors")}
          {selected && ` · ${t(`color_${selected}`)}`}
        </Text>
        {width > 0 && grid(GRID)}
        {COLOR_NAMES.some((name) => used.has(name)) && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {dot}
            <Text style={muted}>{t("usedElsewhere")}</Text>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOwnOpen }}
          onPress={() => setOwnOpen(!isOwnOpen)}
          style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 }}
        >
          <Icon
            name={isOwnOpen ? "ChevronDown" : "ChevronRight"}
            size={14}
            color={theme.colors.foregroundMuted}
          />
          <Text style={muted}>{t("ownColor")}</Text>
        </Pressable>
        {isOwnOpen && <HexInput theme={theme} label={t("ownColor")} onChange={(hex) => onChange(shaded(hex))} />}
      </View>
    </ScrollView>
  );
}

function HexInput({ theme, label, onChange }: { theme: PluginTheme; label: string; onChange(hex: string): void }) {
  const [text, setText] = useState("");
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder="#CC5210"
      placeholderTextColor={theme.colors.foregroundMuted}
      value={text}
      onChangeText={(typed) => {
        setText(typed);
        const hex = parseHex(typed);
        if (hex) onChange(hex);
      }}
      autoFocus
      autoCapitalize="characters"
      autoCorrect={false}
      maxLength={7}
      style={{
        width: 130,
        height: 36,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.base ?? 14,
      }}
    />
  );
}
