import {
  Image,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { type ReactNode } from "react";
import Icon from "./Icon";
import type { IconName } from "./icon-types";
import { tokens, useTheme } from "@/theme";
import { typography } from "./ui";
import type { Person } from "../../../family-graph";
export function Copy({
  children,
  kind = "body",
  accent = false,
}: {
  children: ReactNode;
  kind?: "body" | "small" | "heading" | "bold" | "title";
  accent?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole={kind === "heading" ? "header" : undefined}
      style={[
        kind === "small" ? typography.caption : typography.body,
        {
          flexShrink: 1,
          color: accent
            ? colors.coral
            : kind === "small"
              ? colors.muted
              : colors.heading,
        },
        (kind === "bold" || kind === "heading" || kind === "title") && {
          fontFamily: "DM Sans SemiBold",
        },
        kind === "heading" && {
          fontSize: tokens.type.title,
          lineHeight: 34,
          letterSpacing: -0.7,
        },
        kind === "title" && { fontSize: 20, lineHeight: 26 },
      ]}
    >
      {children}
    </Text>
  );
}
export function Face({ p, size = 44 }: { p: Person; size?: number }) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (p.photo && !p.restricted)
    return <Image source={{ uri: p.photo }} style={shape} />;
  return (
    <View
      style={[
        shape,
        {
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.tint,
        },
      ]}
    >
      {p.restricted ? (
        <Icon name="LockKeyhole" color={colors.coral} />
      ) : (
        <Copy kind="bold" accent>
          {p.name
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0])
            .join("")
            .toUpperCase()}
        </Copy>
      )}
    </View>
  );
}
export function Row({
  title,
  detail,
  icon,
  onPress,
  chosen,
  face,
}: {
  title: string;
  detail?: string;
  icon?: IconName;
  onPress: () => void;
  chosen?: boolean;
  face?: Person;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        minHeight: 58,
        padding: tokens.space.md,
        gap: 12,
        borderRadius: tokens.radius.md,
        backgroundColor: pressed || chosen ? colors.tint : colors.surface,
        borderColor: chosen ? colors.coral : colors.rule,
        borderWidth: 1,
      })}
    >
      {face ? (
        <Face p={face} />
      ) : icon ? (
        <Icon name={icon} color={colors.coral} />
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Copy kind="bold">{title}</Copy>
        {detail ? <Copy kind="small">{detail}</Copy> : null}
      </View>
      <Icon
        name={chosen ? "Check" : "ChevronRight"}
        color={chosen ? colors.coral : colors.muted}
        size={18}
      />
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: tokens.space.sm }}>
      <Copy kind="bold">{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          typography.body,
          {
            minHeight: props.multiline ? 106 : 50,
            borderRadius: tokens.radius.md,
            paddingHorizontal: tokens.space.md,
            paddingVertical: 12,
            backgroundColor: colors.surface,
            color: colors.ink,
            borderColor: colors.rule,
            borderWidth: 1,
            textAlignVertical: props.multiline ? "top" : "center",
          },
        ]}
        {...props}
      />
    </View>
  );
}
export function Entry({ label, value }: { label: string; value?: string }) {
  const { colors } = useTheme();
  return value ? (
    <View
      style={{
        borderBottomColor: colors.rule,
        borderBottomWidth: 1,
        gap: 4,
        paddingBottom: 12,
      }}
    >
      <Copy kind="small">{label}</Copy>
      <Copy>{value}</Copy>
    </View>
  ) : null;
}
