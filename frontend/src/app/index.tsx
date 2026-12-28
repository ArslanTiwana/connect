import FamilyScreen from "@/components/Family";
import type { Family } from "../../../family-graph";
import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Action, Card, typography } from "@/components/ui";
import { tokens, useTheme } from "@/theme";
import { useLanguage } from "@/i18n";
type Profile = {
  tree: Family;
  name: string;
  bio: string;
  education: string;
  occupation: string;
};
export default function Home() {
  const router = useRouter(),
    { colors } = useTheme(),
    { t, language } = useLanguage();
  const [username, U] = useState(""),
    [password, P] = useState(""),
    [busy, B] = useState(false),
    [profile, S] = useState<Profile>(),
    [error, E] = useState(false);
  const [showTree, openTree] = useState(false);
  const heading = [typography.heading, { color: colors.heading }],
    body = [typography.body, { color: colors.ink }],
    caption = [typography.caption, { color: colors.muted }];
  const input = [
    ...body,
    {
      borderRadius: tokens.radius.md,
      borderColor: colors.rule,
      borderWidth: 1,
      paddingHorizontal: tokens.space.md,
      minHeight: 48,
    },
  ];
  async function signIn() {
    B(true);
    E(false);
    try {
      const response = await fetch(
        process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "") + "/api/v1/member",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        },
      );
      if (!response.ok) throw Error();
      const record = await response.json();
      if (!record.name) throw Error();
      S(record);
      P("");
    } catch {
      E(true);
    } finally {
      B(false);
    }
  }
  if (profile?.tree && showTree)
    return <FamilyScreen family={profile.tree} back={() => openTree(false)} />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: tokens.space.lg,
          gap: tokens.space.lg,
          maxWidth: 540,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <Text style={[...body, { fontFamily: "DM Sans SemiBold" }]}>
            TiwanaConnect
          </Text>
          <Action
            secondary
            label={t.settings}
            onPress={() => router.push("/settings")}
          />
        </View>
        <View style={{ marginTop: tokens.space.xl, gap: 8 }}>
          <Text accessibilityRole="header" style={heading}>
            {profile ? t.profile : t.welcome}
          </Text>
          {!profile && <Text style={caption}>{t.subtitle}</Text>}
        </View>
        {profile ? (
          <Card>
            <Text style={heading}>{profile.name}</Text>
            {[profile.occupation, profile.education, profile.bio].map((v, i) =>
              v ? (
                <Text key={i} style={body}>
                  {v}
                </Text>
              ) : null,
            )}
            {profile.tree && (
              <Action
                label={
                  language === "en" ? "Explore family tree" : "Shajra-e-Nasab"
                }
                onPress={() => openTree(true)}
              />
            )}
            <Action
              secondary
              label={t.logout}
              onPress={() => {
                S(undefined);
                U("");
              }}
            />
          </Card>
        ) : (
          <Card>
            <Text style={body}>{t.username}</Text>
            <TextInput
              accessibilityLabel={t.username}
              autoCapitalize="none"
              autoComplete="username"
              value={username}
              onChangeText={U}
              style={input}
            />
            <Text style={body}>{t.password}</Text>
            <TextInput
              accessibilityLabel={t.password}
              autoComplete="current-password"
              secureTextEntry
              value={password}
              onChangeText={P}
              style={input}
            />
            {error && (
              <Text
                accessibilityRole="alert"
                style={[...caption, { color: colors.danger }]}
              >
                {t.error}
              </Text>
            )}
            <Action
              label={busy ? t.working : t.login}
              onPress={signIn}
              disabled={busy || !username.trim() || !password}
            />
            <Text style={caption}>{t.help}</Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
