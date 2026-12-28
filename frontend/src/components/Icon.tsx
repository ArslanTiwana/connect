import { Text } from "react-native";
import type { IconProps } from "./icon-types";
const marks: Partial<Record<IconProps["name"], string>> = {
  ChevronLeft: "‹",
  ChevronRight: "›",
  Check: "✓",
  AtSign: "@",
  Ellipsis: "•••",
  Settings: "⚙",
  Network: "⑂",
  RefreshCw: "↻",
  House: "⌂",
  Search: "⌕",
  Mail: "✉",
  Pencil: "✎",
  Phone: "☏",
};
export default function Icon({ name, color, size = 21 }: IconProps) {
  const mark = marks[name];
  return mark ? (
    <Text accessible={false} style={{ fontSize: size, color }}>
      {mark}
    </Text>
  ) : null;
}
