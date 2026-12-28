import type { Contact } from "./member-profile";

export const publication = ["Private", "Profile", "Directory"] as const;
export type Visibility = (typeof publication)[number];
export const categories = ["Profession", "Business"] as const;
export type Kind = (typeof categories)[number];
export type Category = {
  id: string;
  name: string;
  kind: Kind;
  active: boolean;
  version: number;
};
export const types = ["Job", "Internship", "Help"] as const;
export type Type = (typeof types)[number];
export type Channels = { phone: string; whatsapp: string; email: string };
export type Occupation = {
  role: string;
  category: string;
  employer: string;
  experience: string;
  link: string;
};
export type Business = {
  name: string;
  description: string;
  category: string;
  location: string;
  contact: Channels;
  website: string;
  images: string[];
};
export type Details = {
  education: string;
  skills: string;
  roles: Occupation[];
  business: Business | null;
  contact: Channels;
};
export type Profile = {
  member: string;
  name: string;
  version: number;
  visibility: Visibility;
  broader: boolean;
  details: Details;
  editable: boolean;
  offline: boolean;
  restricted: boolean;
  consentAt?: string;
  portrait?: boolean;
};
export type Ad = {
  kind: Type;
  title: string;
  description: string;
  location: string;
  category: string;
  contact: Channels;
};
export type Listing = Ad & {
  id: string;
  version: number;
  name: string;
  mine: boolean;
  created: string;
  state: "Published" | "Closed" | "Pending" | "Rejected";
};
export type Network = {
  profiles: Profile[];
  listings: Listing[];
  categories: Category[];
  nonce: string;
  image?: string;
};
export type Change =
  | { op: "read"; target?: string }
  | { op: "image"; member: string; image: string }
  | {
      op: "save";
      member: string;
      version: number;
      visibility: Visibility;
      broader: boolean;
      details: Details;
      consent: boolean;
    }
  | {
      op: "category";
      id?: string;
      version: number;
      kind: Kind;
      name: string;
      active: boolean;
    }
  | { op: "create" | "edit"; id: string; version: number; ad: Ad }
  | {
      op: "delete" | "close" | "approve" | "reject";
      id: string;
      version: number;
    };
export const emptyChannels = (): Channels => ({
  phone: "",
  whatsapp: "",
  email: "",
});
export const blankRole = (): Occupation => ({
  role: "",
  category: "",
  employer: "",
  experience: "",
  link: "",
});
export const blankBusiness = (): Business => ({
  name: "",
  description: "",
  category: "",
  location: "",
  website: "",
  images: [],
  contact: emptyChannels(),
});
export const blankDetails = (): Details => ({
  roles: [],
  skills: "",
  education: "",
  contact: emptyChannels(),
  business: null,
});
export const blankAd = (kind: Type): Ad => ({
  kind,
  title: "",
  description: "",
  location: "",
  category: "",
  contact: emptyChannels(),
});
export const adFields = ({
  kind,
  title,
  description,
  location,
  category,
  contact,
}: Ad): Ad => ({ kind, title, description, location, category, contact });
export const submission = (
  { member, version, details, broader, visibility }: Profile,
  consent = false,
): Change => ({
  op: "save",
  member,
  version,
  details,
  broader,
  visibility,
  consent,
});
export const hasContact = (c: Channels) =>
  !!(c.phone.trim() || c.whatsapp.trim() || c.email.trim());
export const activeProfile = (d: Details) =>
  !!(d.roles.length || d.business || d.skills.trim() || d.education.trim());
export const categoryName = (list: Category[], id: string) =>
  list.find((x) => x.id === id)?.name || "";
export function validSite(s: string) {
  if (!s.trim()) return true;
  try {
    const u = new URL(s.trim());
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      u.hostname.includes(".") &&
      !/[\s\\]/.test(s.trim()) &&
      !/^\d+(\.\d+)+$/.test(u.hostname)
    );
  } catch {
    return false;
  }
}
export function digits(value: string) {
  const number = value.replace(/[^0-9]/g, "");
  if (number.startsWith("00")) return number.slice(2);
  if (number.startsWith("0")) return "92" + number.slice(1);
  return /^3\d{9}$/.test(number) ? "92" + number : number;
}
export const validPhone = (s: string) =>
  !s.trim() ||
  (/^\+?[0-9 ()-]{7,24}$/.test(s.trim()) && /^[1-9]\d{6,14}$/.test(digits(s)));
export const validContact = (c: Channels) =>
  validPhone(c.phone) &&
  validPhone(c.whatsapp) &&
  (!c.email.trim() || /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(c.email.trim()));
export function channels(c: Channels) {
  const rows: [string, string, string][] = [];
  if (c.phone) rows.push(["Phone", c.phone, "tel:+" + digits(c.phone)]);
  if (c.whatsapp)
    rows.push(["WhatsApp", c.whatsapp, "https://wa.me/" + digits(c.whatsapp)]);
  if (c.email)
    rows.push([
      "Email",
      c.email,
      "mailto:" + encodeURIComponent(c.email).replace("%40", "@"),
    ]);
  return rows;
}
export function shared(
  c: Channels,
  person: { phone: string; email: string; contact: Contact },
  viewer: string,
  close: boolean,
) {
  function permitted(field: "phone" | "email") {
    const v = person.contact[field];
    return (
      v.mode === "Everyone" ||
      (!!viewer &&
        ((v.mode === "Close relatives" && close) ||
          (v.mode === "Selected members" && v.selected.includes(viewer))))
    );
  }
  const phone = (v: string) =>
    v && digits(v) === digits(person.phone) && !permitted("phone") ? "" : v;
  return {
    phone: phone(c.phone),
    whatsapp: phone(c.whatsapp),
    email:
      c.email.trim().toLowerCase() === person.email.trim().toLowerCase() &&
      !permitted("email")
        ? ""
        : c.email,
  };
}
export function canShowIdentity(
  p: { gender: string; visible: boolean; extra: string[] },
  broader: boolean,
  viewer: string,
  close: boolean,
) {
  return (
    p.gender === "Male" ||
    p.visible ||
    broader ||
    (!!viewer && (close || p.extra.includes(viewer)))
  );
}
export function matchesProfile(
  p: Profile,
  categories: Category[],
  query: string,
  skill: string,
  category: string,
) {
  const d = p.details,
    b = d.business;
  const text = [
    p.name,
    d.skills,
    d.education,
    ...d.roles.flatMap((r) => [
      r.role,
      r.employer,
      r.experience,
      categoryName(categories, r.category),
    ]),
    b?.name,
    b?.location,
    b?.description,
    categoryName(categories, b?.category || ""),
  ]
    .join(" ")
    .toLowerCase();
  return (
    (!category ||
      d.roles.some((r) => r.category === category) ||
      b?.category === category) &&
    d.skills.toLowerCase().includes(skill.trim().toLowerCase()) &&
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((word) => text.includes(word))
  );
}
export function directoryRows(n: Network) {
  const title = [
    "Member",
    "Occupations",
    "Education",
    "Skills",
    "Professional contact",
    "Business",
    "Business category",
    "Location",
    "Business contact",
    "Website",
  ];
  const contact = (c: Channels) =>
    channels(c)
      .map(([key, value]) => key + " " + value)
      .join(", ");
  return [
    title,
    ...n.profiles
      .filter((p) => p.visibility === "Directory")
      .map((p) => {
        const d = p.details,
          b = d.business;
        return [
          p.name,
          d.roles
            .map((r) =>
              [
                r.role,
                categoryName(n.categories, r.category),
                r.employer,
                r.experience,
                r.link,
              ]
                .filter(Boolean)
                .join(" / "),
            )
            .join(", "),
          d.education,
          d.skills,
          contact(d.contact),
          b?.name || "",
          categoryName(n.categories, b?.category || ""),
          b?.location || "",
          b ? contact(b.contact) : "",
          b?.website || "",
        ];
      }),
  ];
}
