import { useState } from "react";
import { Text, ScrollView, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  type Family,
  direction,
  other,
  routes,
  relationship,
  lineage,
} from "../../../family-graph";
import { useLanguage } from "@/i18n";
import { tokens, useTheme } from "@/theme";
import { Action, Card, typography } from "./ui";
export default function FamilyScreen({
  family,
  start,
  inspect,
  back,
}: {
  family: Family;
  start: string;
  inspect: (id: string) => void;
  back: () => void;
}) {
  const { language, t } = useLanguage(),
    { colors } = useTheme(),
    ur = language === "romanUrdu";
  const [root, center] = useState(start || family.me),
    [query, search] = useState(""),
    [paternal, toggle] = useState(false),
    [target, set] = useState("");
  const get = (id: string) => family.people.find((p) => p.id === id)!;
  const links = lineage(family, paternal).filter((e) => other(e, root));
  const style = [typography.body, { color: colors.ink }];
  function open(id: string) {
    center(id);
    search("");
    set("");
  }
  const paths = target ? routes(family, root, target) : [];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        contentContainerStyle={{
          padding: tokens.space.md,
          gap: tokens.space.md,
        }}
      >
        <Action secondary label={t.back} onPress={back} />
        <Text style={[typography.heading, { color: colors.heading }]}>
          Shajra-e-Nasab
        </Text>
        <Card>
          <Text style={style}>{get(root).name}</Text>
          <Action
            label={ur ? "Profile dekhein" : "View profile"}
            secondary
            onPress={() => inspect(root)}
          />
          <Action
            label={
              paternal
                ? ur
                  ? "Poora khandan"
                  : "Full family"
                : ur
                  ? "Walid ka shajra"
                  : "Paternal lineage"
            }
            onPress={() => toggle(!paternal)}
          />
          {links.map((e, i) => (
            <Action
              secondary
              key={i}
              label={
                direction(e, get(other(e, root)), ur) +
                " · " +
                get(other(e, root)).name
              }
              onPress={() => open(other(e, root))}
            />
          ))}
        </Card>
        {target && (
          <Card>
            {!paths.length && (
              <Text style={style}>
                {ur ? "Rishta darj nahi" : "No recorded connection"}
              </Text>
            )}
            {paths.map((r, i) => (
              <Text key={i} style={style}>
                {relationship(r, get(target), ur)} ·{" "}
                {r.nodes.map((id) => get(id).name).join(" → ")}
              </Text>
            ))}
            <Action
              label={ur ? "Markaz banayein" : "Center member"}
              onPress={() => open(target)}
            />
          </Card>
        )}
        <TextInput
          value={query}
          onChangeText={search}
          placeholderTextColor={colors.muted}
          placeholder={ur ? "Naam se dhoondein" : "Find a relationship"}
          style={[
            ...style,
            { padding: tokens.space.md, backgroundColor: colors.surface },
          ]}
        />
        {family.people
          .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
          .map((p) => (
            <Action
              key={p.id}
              label={p.name}
              secondary
              onPress={() => {
                set(p.id);
                search("");
              }}
            />
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}
