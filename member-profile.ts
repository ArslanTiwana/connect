import type { Family, Person } from "./family-graph";
export type ContactKey = "phone" | "email" | "address";
export const fields: ContactKey[] = ["phone", "email", "address"];
export const audiences = [
  "Hidden",
  "Close relatives",
  "Selected members",
  "Everyone",
] as const;
export type Audience = (typeof audiences)[number];
export type Contact = Record<
  ContactKey,
  { mode: Audience; selected: string[] }
>;
export type Details = {
  bio: string;
  occupation: string;
  education: string;
  phone: string;
  email: string;
  address: string;
};
export type Preferences = {
  contact: Contact;
  visible: boolean;
  extra: string[];
};
// Navigation and the member API use the same family module switches.
export function memberModules(disabled: readonly string[], deceased: boolean) {
  const enabled = (key: string) => !disabled.includes(key);
  return {
    elections: enabled("Elections"),
    welfare: enabled("Welfare"),
    fundraising: enabled("Fundraising"),
    events: enabled("Events"),
    feed: enabled("Newsfeed"),
    network: !deceased && enabled("Professional network"),
    requests: !deceased && enabled("Member requests"),
    notifications: !deceased && enabled("Notifications"),
  };
}
export type MemberModules = ReturnType<typeof memberModules>;
export type MemberHome = {
  modules: MemberModules;
  expires: number;
  notificationsEnabled: boolean;
  requestsEnabled: boolean;
  networkEnabled: boolean;
  tree: Family;
  owner: Details & Preferences & { updated: string; username: string };
  policy: string[];
  family: string;
  logo?: string | null;
};
export type PublicProfile = Person &
  Details & {
    professional?: Pick<
      import("./network").Profile,
      "name" | "visibility" | "details"
    >;
  };
export function detailsFor(
  person: Person,
  raw: Details & { contact: Contact },
  viewer: string,
  close: boolean,
): PublicProfile {
  const known = !person.restricted;
  function value(key: ContactKey) {
    const { mode, selected } = raw.contact[key];
    return known &&
      (viewer === person.id ||
        mode === "Everyone" ||
        (mode === "Close relatives" && close) ||
        (mode === "Selected members" && selected.includes(viewer)))
      ? raw[key]
      : "";
  }
  return {
    ...person,
    bio: known ? raw.bio : "",
    education: known ? raw.education : "",
    occupation: known ? raw.occupation : "",
    phone: value("phone"),
    email: value("email"),
    address: value("address"),
  };
}
export function validRecipients(
  prefs: Preferences,
  self: string,
  active: Set<string>,
  old: Preferences,
) {
  // Preserve pre-existing selections for archived people, but never grant a new
  // exception outside the authenticated family or to an archived member.
  function valid(ids: string[], before: string[]) {
    return (
      new Set(ids).size === ids.length &&
      ids.every((id) => id !== self && (active.has(id) || before.includes(id)))
    );
  }
  return (
    valid(prefs.extra, old.extra) &&
    fields.every((key) =>
      valid(prefs.contact[key].selected, old.contact[key].selected),
    )
  );
}
export function displayName(p: Person, ur: boolean) {
  return ur && p.restricted
    ? p.name
        .replace(/^Daughter of (.*)$/, "$1 ki beti")
        .replace(/^Wife of (.*)$/, "$1 ki biwi")
        .replace(/^Mother of (.*)$/, "$1 ki walida")
        .replace(/^Family member$/, "Khandan ka fard")
    : p.name;
}
