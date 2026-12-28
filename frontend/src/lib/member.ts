import type { Feed } from "../../../feed";
import type { CalendarData } from "../../../events";
import type { Fundraising } from "../../../fundraising";
import type { Welfare } from "../../../welfare";
import type { Governance } from "../../../governance";
import type { MemberHome, PublicProfile } from "../../../member-profile";
export function browserSession() {
  return (
    typeof window !== "undefined" &&
    window.location?.hostname === "tiwanaconnect-mobile.vercel.app"
  );
}
export class MemberError extends Error {}
// Module screens share one signed-in root. Ignore callbacks for a previous session.
type AccessChange = (
  reason: "restricted" | "disabled",
  operation: unknown,
) => void;
let observer: { token: string; change: AccessChange } | undefined;
export function observeAccess(token: string, change: AccessChange) {
  const entry = { token, change };
  observer = entry;
  return () => {
    if (observer === entry) observer = undefined;
  };
}
export type Reply = MemberHome & {
  notifications?: import("../../../notifications").Center;
  requests?: import("../../../requests").Inbox;
  network?: import("../../../network").Network;
  feed?: Feed;
  calendar?: CalendarData;
  fundraising?: Fundraising;
  governance?: Governance;
  welfare?: Welfare;
  token?: string;
  view?: string;
  profile?: PublicProfile;
};
export async function request(
  body: Record<string, unknown>,
  token = "",
  expires?: number,
): Promise<Reply> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base) throw new MemberError("offline");
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 20000);
  try {
    const res = await fetch((browserSession() ? "" : base) + "/api/v1/member", {
      method: "POST",
      signal: control.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token
          ? browserSession()
            ? { "X-Member-View": token }
            : { Authorization: "Bearer " + token }
          : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      if (
        token &&
        observer?.token === token &&
        (data.error === "restricted" || data.error === "disabled")
      )
        observer.change(data.error, body.op);
      throw new MemberError(data.error || "offline");
    }
    if (expires && expires <= Date.now() && body.op !== "logout")
      throw new MemberError("expired");
    return data;
  } finally {
    clearTimeout(timer);
  }
}
