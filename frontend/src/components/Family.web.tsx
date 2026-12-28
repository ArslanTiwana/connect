import { Explorer } from "../../../family-tree";
import type { Family } from "../../../family-graph";
import "../../../family-tree.css";
import { useLanguage } from "@/i18n";
import { useTheme } from "@/theme";
export default function FamilyScreen({
  family,
  back,
}: {
  family: Family;
  back: () => void;
}) {
  const { language } = useLanguage(),
    { mode } = useTheme();
  return (
    <Explorer
      family={family}
      account={family.me}
      mode={mode}
      ur={language === "romanUrdu"}
      back={back}
      canPrint
    />
  );
}
