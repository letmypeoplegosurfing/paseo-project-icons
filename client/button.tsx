import type { PluginTheme } from "@getpaseo/plugin";
import { Pressable, Text } from "react-native";

export function Button({
  theme,
  label,
  accessibilityLabel = label,
  primary = false,
  disabled = false,
  onPress,
}: {
  theme: PluginTheme;
  label: string;
  accessibilityLabel?: string;
  primary?: boolean;
  disabled?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 34,
        paddingHorizontal: 14,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: primary ? theme.colors.accent : theme.colors.border,
        backgroundColor: primary ? theme.colors.accent : theme.colors.surface1,
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      })}
    >
      <Text
        numberOfLines={1}
        style={{
          color: primary ? theme.colors.accentForeground : theme.colors.foreground,
          fontSize: theme.fontSize?.base ?? 14,
          fontWeight: "500",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
