import { SafeAreaView } from "react-native-safe-area-context";
import { Alert } from "react-native";
import { printAsync } from "expo-print";
import { useLanguage } from "@/i18n";
import { useTheme } from "@/theme";
import type { Family } from "../../../family-graph";
import TreeCanvas from "./TreeCanvas";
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
  const { language } = useLanguage(),
    { mode, colors } = useTheme(),
    ur = language === "romanUrdu";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <TreeCanvas
        family={family}
        start={start}
        back={async () => back()}
        inspect={async (id) => inspect(id)}
        mode={mode}
        ur={ur}
        print={async (html) => {
          try {
            await printAsync({ html });
          } catch {
            Alert.alert(
              ur
                ? "Print mukammal nahin hua"
                : "Printing was cancelled or unavailable",
            );
          }
        }}
        dom={{
          style: { flex: 1 },
          useExpoDOMWebView: false,
          scrollEnabled: false,
        }}
      />
    </SafeAreaView>
  );
}
