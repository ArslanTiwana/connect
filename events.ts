export const categories = ["Gathering", "Wedding", "Janazah", "Other"] as const;
export const responses = ["Attending", "Maybe", "Unable to attend"] as const;
export const reminders = [1440, 60, 0] as const;
export type RSVP = (typeof responses)[number];
export type FunctionSlot = {
  name: string;
  day: string;
  time: string;
  venue: string;
  map: string;
};
export type Guest = { id: string; name: string; response: RSVP | null };
export type Audience = {
  everyone: boolean;
  branches: string[];
  individuals: string[];
};
export type Draft = Audience & {
  title: string;
  category: (typeof categories)[number];
  description: string;
  functions: FunctionSlot[];
};
export type Invitation = Draft & {
  id: string;
  version: number;
  official: boolean;
  organizer: string;
  mine: boolean;
  cancelled: boolean;
  hasImage: boolean;
  guests?: Guest[];
  response?: RSVP | null;
  reminder?: number;
};
export type Alert = {
  id: string;
  eventId: string;
  title: string;
  urgent: boolean;
  kind: string;
  due: string;
  read: boolean;
};
export type Preferences = { regular: boolean; urgent: boolean };
export type PersonOption = {
  id: string;
  name: string;
  eligible: boolean;
  branch: boolean;
  members: string[];
};
export type CalendarData = {
  nonce: string;
  people: PersonOption[];
  events: Invitation[];
  alerts: Alert[];
  preferences: Preferences;
  image?: string;
  webKey?: string;
};
export type Device =
  | { expo: string }
  | { endpoint: string; keys: { p256dh: string; auth: string } };
export type EventAction =
  | { op: "read" | "alerts" | "mark" | "webKey" }
  | { op: "dismiss"; id: string }
  | { op: "register" | "unregister"; device: Device }
  | { op: "preferences"; preferences: Preferences }
  | { op: "create"; nonce: string; draft: Draft; image?: string }
  | { op: "edit"; id: string; version: number; draft: Draft; image?: string }
  | { op: "cancel"; id: string; version: number }
  | { op: "image"; id: string; version: number }
  | { op: "respond"; id: string; version: number; response: RSVP }
  | { op: "remind"; id: string; version: number; minutes: number };
export function blankSlot(): FunctionSlot {
  return { name: "", day: "", time: "", venue: "", map: "" };
}
export function blankEvent(): Draft {
  return {
    title: "",
    category: "Gathering",
    description: "",
    functions: [],
    everyone: true,
    branches: [],
    individuals: [],
  };
}
export function editDraft(e: Invitation): Draft {
  const {
    title,
    category,
    description,
    functions,
    everyone,
    branches,
    individuals,
  } = e;
  return {
    title,
    category,
    description,
    functions,
    everyone,
    branches,
    individuals,
  };
}
export function start(f: FunctionSlot) {
  return Date.parse(f.day + "T" + f.time + ":00+05:00");
}
export function validMap(value: string) {
  if (!value) return true;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return false;
    if (
      [
        "maps.app.goo.gl",
        "maps.apple.com",
        "maps.google.com",
        "maps.google.com.pk",
      ].includes(u.hostname)
    )
      return true;
    return (
      [
        "www.google.com",
        "google.com",
        "www.google.com.pk",
        "google.com.pk",
        "goo.gl",
      ].includes(u.hostname) && /^\/maps(?:\/|$)/.test(u.pathname)
    );
  } catch {
    return false;
  }
}
export function validSlot(f: FunctionSlot) {
  return (
    !!f.name.trim() &&
    !!f.venue.trim() &&
    /^\d{4}-\d\d-\d\d$/.test(f.day) &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(f.time) &&
    Number.isFinite(start(f)) &&
    new Date(f.day + "T00:00:00Z").toISOString().slice(0, 10) === f.day &&
    validMap(f.map)
  );
}
export function slotTime(f: FunctionSlot) {
  const h = Number(f.time.slice(0, 2));
  return (h % 12 || 12) + f.time.slice(2) + (h < 12 ? " am" : " pm");
}
export function slotDate(f: FunctionSlot) {
  return new Date(f.day + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function nextSlot(d: Draft, now = Date.now()) {
  return (
    d.functions.find((f) => start(f) > now) ??
    d.functions[d.functions.length - 1]
  );
}
export function status(
  d: Pick<Invitation, "cancelled" | "functions">,
  now = Date.now(),
) {
  return d.cancelled
    ? "Cancelled"
    : d.functions.some((f) => start(f) > now)
      ? "Upcoming"
      : "Past";
}
export function recipients(d: Audience, people: PersonOption[]) {
  const picked = new Set(d.individuals);
  for (const p of people)
    if (p.branch && d.branches.includes(p.id))
      for (const id of p.members) picked.add(id);
  return people
    .filter((p) => p.eligible && (d.everyone || picked.has(p.id)))
    .map((p) => p.id);
}
export function toggle(list: string[], key: string) {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}
export function reminderTimes(
  d: Pick<Draft, "functions">,
  minutes: number,
  now = Date.now(),
) {
  if (!minutes) return [];
  return [
    ...new Set(d.functions.map((f) => start(f) - minutes * 60000)),
  ].filter((due) => due > now);
}
export function attendance(e: Invitation) {
  return [
    ["Event", "Organizer", "Type", "Guest", "RSVP"],
    ...(e.guests ?? []).map((g) => [
      e.title,
      e.organizer,
      e.official ? "Official" : "Personal",
      g.name,
      g.response || "No response",
    ]),
  ];
}
