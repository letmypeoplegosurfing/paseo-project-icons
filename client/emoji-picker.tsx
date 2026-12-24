import type { PluginTheme } from "@getpaseo/plugin";
import { useTranslation } from "@getpaseo/plugin/client";
import { FlatList, Loading, TextInput } from "@getpaseo/plugin/client/ui";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useEmoji } from "./emoji-list";
import { GROUPS, searchEmoji } from "./emoji-search";
import { errorText } from "./error-text";
import type { HostCalls } from "./hosts";
import { messages } from "./messages";

const CELL = 44;

export function EmojiPicker({
  theme,
  calls,
  value,
  onChange,
}: {
  theme: PluginTheme;
  calls: HostCalls;
  value: string;
  onChange(emoji: string): void;
}) {
  const { t } = useTranslation(messages);
  const { data, error } = useEmoji(calls);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<number>(GROUPS[0].number);
  const [width, setWidth] = useState(0);
  const columns = Math.max(1, Math.floor(width / CELL));

  const lines = useMemo(() => {
    const rows = data ?? [];
    const emoji = query.trim()
      ? searchEmoji(rows, query)
      : rows.filter((row) => row[1] === group).map((row) => row[0]);
    return Array.from({ length: Math.ceil(emoji.length / columns) }, (_, index) =>
      emoji.slice(index * columns, (index + 1) * columns),
    );
  }, [data, query, group, columns]);

  const cell = (emoji: string, label: string, selected: boolean, onPress: () => void, fits = false) => (
    <Pressable
      key={emoji}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        width: CELL,
        flexShrink: fits ? 1 : 0,
        height: CELL,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected || pressed ? theme.colors.surface2 : undefined,
      })}
    >
      <Text allowFontScaling={false} style={{ fontSize: 26, lineHeight: 34 }}>
        {emoji}
      </Text>
    </Pressable>
  );

  const muted = { color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.base ?? 14 };
  return (
    <View style={{ flex: 1, minHeight: 0, gap: 8 }}>
      <TextInput
        accessibilityLabel={t("searchEmoji")}
        placeholder={t("searchEmoji")}
        placeholderTextColor={theme.colors.foregroundMuted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        style={{
          height: 38,
          flexShrink: 0,
          paddingHorizontal: 12,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface1,
          color: theme.colors.foreground,
          fontSize: theme.fontSize?.base ?? 14,
        }}
      />
      {!query.trim() && (
        <View style={{ flexDirection: "row", flexShrink: 0 }}>
          {GROUPS.map(({ number, name, emoji }) =>
            cell(emoji, t(name), number === group, () => setGroup(number), true),
          )}
        </View>
      )}
      <View style={{ flex: 1, minHeight: 0 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {error ? (
          <Text style={{ ...muted, color: theme.colors.statusDanger }}>{errorText(error)}</Text>
        ) : data ? (
          <FlatList
            // Starts at the top again when other emoji are shown.
            key={query.trim() || group}
            data={lines}
            keyExtractor={(line) => line[0]}
            getItemLayout={(_, index) => ({ length: CELL, offset: CELL * index, index })}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={muted}>{t("noEmoji")}</Text>}
            renderItem={({ item: line }) => (
              <View style={{ flexDirection: "row" }}>
                {line.map((emoji) => cell(emoji, emoji, emoji === value, () => onChange(emoji)))}
              </View>
            )}
          />
        ) : (
          <Loading />
        )}
      </View>
    </View>
  );
}
