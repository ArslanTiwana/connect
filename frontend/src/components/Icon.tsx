import {
  House,
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  Network,
  ContactRound,
  Ellipsis,
  ChevronRight,
  ChevronLeft,
  Check,
  LockKeyhole,
  Eye,
  Globe,
  SunMoon,
  LogOut,
  KeyRound,
  Settings,
  UserRound,
  Phone,
  MapPin,
  Mail,
  History,
  Search,
  Pencil,
  ShieldCheck,
  RefreshCw,
  UsersRound,
  BookOpen,
  CalendarDays,
  Bell,
  Megaphone,
  HeartHandshake,
  Wallet,
  AtSign,
} from "lucide-react-native";
import type { IconProps } from "./icon-types";
const icons = {
  House,
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  Network,
  ContactRound,
  Ellipsis,
  ChevronRight,
  ChevronLeft,
  Check,
  LockKeyhole,
  Eye,
  Globe,
  SunMoon,
  LogOut,
  KeyRound,
  Settings,
  UserRound,
  Phone,
  MapPin,
  Mail,
  History,
  Search,
  Pencil,
  ShieldCheck,
  RefreshCw,
  UsersRound,
  BookOpen,
  CalendarDays,
  Bell,
  Megaphone,
  HeartHandshake,
  Wallet,
  AtSign,
};
export default function Icon({ name, color, size = 21 }: IconProps) {
  const Glyph = icons[name];
  return (
    <Glyph
      accessible={false}
      color={color}
      size={size}
      strokeWidth={1.85}
      style={{ flexShrink: 0 }}
    />
  );
}
