import type { Audience, Device, PersonOption } from "./events";
export const reactions = ["Like", "MashaAllah", "Mubarak Ho", "Ameen"] as const;
export const identities = ["Profile", "Anonymous", "Reveal"] as const;
export type Identity = (typeof identities)[number];
export type Reaction = (typeof reactions)[number];
export type Poll = { question: string; options: string[] };
export type Story = Audience & {
  category: string;
  message: string;
  images: string[];
  poll: Poll | null;
  comments: boolean;
  identity: Identity;
  invitation: string;
};
export const blankStory = (category = ""): Story => ({
  category,
  message: "",
  images: [],
  poll: null,
  comments: true,
  identity: "Profile",
  everyone: true,
  individuals: [],
  branches: [],
  invitation: "",
});
export type Category = { id: string; name: string; active: boolean };
export type Reply = {
  id: string;
  author: string;
  mine: boolean;
  body: string;
  version: number;
  created: string;
};
export type Post = {
  id: string;
  version: number;
  author: string;
  official: boolean;
  mine: boolean;
  created: string;
  pinned: boolean;
  closed: boolean;
  live?: Story;
  draft?: Story;
  review?: "Pending" | "Published" | "Rejected";
  authorRecord?: string;
  replies: Reply[];
  reactions: Record<Reaction, number>;
  reacted?: Reaction;
  votes: number[];
  choice?: number;
  reports: { id: string; target: string; created: string }[];
  unread: boolean;
};
export type Feed = {
  nonce: string;
  people: PersonOption[];
  categories: Category[];
  posts: Post[];
  alerts: boolean;
  inbox: { id: string; read: boolean; created: string }[];
  events: { id: string; title: string }[];
  image?: string;
  webKey?: string;
  dispatch?: string;
};
export type Reference = { id: string; version: number };
export type Change =
  | { op: "read" | "webKey" | "mark" | "inbox" }
  | { op: "register" | "unregister"; device: Device }
  | { op: "alerts"; enabled: boolean }
  | { op: "dismiss"; id: string }
  | { op: "image"; id: string; image: string }
  | { op: "category"; id?: string; name: string; active: boolean }
  | { op: "create"; id: string; story: Story; pin?: boolean }
  | (Reference &
      (
        | { op: "edit"; story: Story }
        | { op: "approve" | "reject" | "delete" | "close" | "seen" }
        | { op: "pin"; pin: boolean }
        | { op: "react"; reaction: Reaction | null }
        | { op: "vote"; choice: number }
        | { op: "comment"; body: string }
        | { op: "editComment"; comment: string; revision: number; body: string }
        | { op: "deleteComment"; comment: string; revision: number }
        | { op: "report"; target: string }
        | { op: "dismissReport"; report: string }
      ));
export function validPoll(poll: Poll) {
  const choices = poll.options.map((x) => x.trim().toLowerCase());
  return (
    !!poll.question.trim() &&
    choices.length >= 2 &&
    choices.length <= 8 &&
    choices.every(Boolean) &&
    new Set(choices).size === choices.length
  );
}
export function validStory(s: Story) {
  return (
    !!(s.message.trim() || s.images.length || s.poll) &&
    (!s.poll || validPoll(s.poll)) &&
    s.everyone === (!s.individuals.length && !s.branches.length)
  );
}
export function summary(s: Story) {
  return s.message || s.poll?.question || "Photos";
}
export function audienceStory(s: Story, canOpen: boolean): Story {
  return {
    ...s,
    identity: "Profile",
    everyone: false,
    branches: [],
    individuals: [],
    invitation: canOpen ? s.invitation : "",
  };
}
export function memberLabel(s: Story, masked: string, actual: string) {
  return s.identity === "Anonymous"
    ? "Anonymous"
    : s.identity === "Reveal"
      ? actual
      : masked;
}
export function feedOrder(a: Post, b: Post) {
  return (
    Number(b.pinned) - Number(a.pinned) || b.created.localeCompare(a.created)
  );
}
export function results(p: Poll, choices: number[]) {
  return p.options.map((_, i) => choices.filter((v) => v === i).length);
}
export function totalImages(s: Story) {
  return s.images.reduce(
    (n, x) => n + (x.startsWith("data:") ? x.length : 0),
    0,
  );
}
