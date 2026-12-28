import type { PersonOption } from "./events";

export const categoryModule = {
  elections: "Elections",
  welfare: "Welfare",
  requests: "Member requests",
  campaigns: "Fundraising",
  custom: "Notifications",
  regular: "Events",
  urgent: "Events",
  announcements: "Newsfeed",
} as const;
export type Category = keyof typeof categoryModule;
export type Preferences = Record<Category | "push" | "inbox", boolean>;
export type Notice = {
  source: "event" | "post" | "notice";
  id: string;
  resource?: string;
  kind: string;
  category: Category;
  title?: string;
  message?: string;
  due: string;
  read: boolean;
};
export type Center = {
  items: Notice[];
  settings: Preferences;
  disabled: string[];
  webKey?: string;
  opened?: Notice;
  registered: boolean;
};
export type Sender = {
  nonce: string;
  people: PersonOption[];
  accepted?: boolean;
};
export type AudienceMode = "all" | "branches" | "individuals";
export function recipients(
  people: PersonOption[],
  mode: AudienceMode,
  ids: string[],
) {
  const valid = new Set(people.filter((p) => p.eligible).map((p) => p.id));
  if (mode === "all") return ids.length ? [] : [...valid].sort();
  const result = new Set<string>();
  for (const id of ids) {
    const row = people.find((p) => p.id === id);
    if (!row || (mode === "branches" ? !row.branch : !row.eligible)) return [];
    for (const key of mode === "branches" ? row.members : [id])
      if (valid.has(key)) result.add(key);
  }
  return [...result].sort();
}
export const day = 86400000;
export function historyWindow(now: Date) {
  return { lte: now, gt: new Date(now.getTime() - 30 * day) };
}
