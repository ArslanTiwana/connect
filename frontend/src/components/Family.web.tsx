import { Explorer } from "../../../family-tree";
import type { Family } from "../../../family-graph";
import "../../../family-tree.css";
import { useLanguage } from "@/i18n";
import { useTheme } from "@/theme";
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
    { mode } = useTheme();
  return (
    <Explorer
      family={{ ...family, me: start || family.me }}
      onRecord={inspect}
      account={family.me}
      mode={mode}
      ur={language === "romanUrdu"}
      back={back}
      canPrint
    />
  );
}
