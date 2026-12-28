"use client";
import NotificationDesk from "./notifications";
import { RequestDesk } from "./requests";
import { NetworkDesk } from "./network";
import { FeedDesk } from "./feed";
import { EventDesk } from "./events";
import { useEffect, useState } from "react";
import {
  Mail,
  Bell,
  Users,
  LayoutDashboard,
  Vote,
  HeartHandshake,
  Megaphone,
  CalendarDays,
  Newspaper,
  BriefcaseBusiness,
  Settings,
  ScrollText,
  ShieldCheck,
  KeyRound,
  UserRoundCog,
  LogOut,
  Menu,
  Sun,
  Moon,
  Network,
  ArrowRight,
  LockKeyhole,
  ArrowLeft,
  Plus,
  X,
  ChevronRight,
} from "lucide-react";
import type { Workspace } from "@/lib/registry";
import {
  Notice,
  Brand,
  Code,
  Password,
  Username,
  api,
  can,
  form,
  Title,
  type Controls,
  type Result,
} from "./ui";
import { CampaignDesk } from "./campaigns";
import { WelfareDesk } from "./welfare";
import { Elections } from "./elections";
import { Directory, Editor, Details, Tree } from "./registry";
import { Manage, Events, Security, SettingsForm } from "./management";
type Start = { setup?: boolean; reference?: string; me?: undefined };
function Login({ start, fail }: { start: Start; fail: (m: string) => void }) {
  const [challenge, C] = useState(false),
    [reference, R] = useState(start.reference),
    [busy, B] = useState(false);
  return (
    <main className="login">
      <div className="loginBox">
        <Brand />
        <section className="panel stack">
          <div>
            <h1>{start.setup ? "Administrator setup" : "Administration"}</h1>
            <p>
              {start.setup
                ? "Activate the first super admin on an approved device."
                : "Sign in with your administrator account."}
            </p>
          </div>
          {start.setup && !reference ? (
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                B(true);
                try {
                  R((await api({ op: "pair" })).reference);
                } catch (e) {
                  fail((e as Error).message);
                } finally {
                  B(false);
                }
              }}
            >
              Request device approval
              <ArrowRight />
            </button>
          ) : (
            <>
              {start.setup && (
                <div className="notice">
                  <strong>Device reference</strong>
                  <code>{reference}</code>
                  <p>
                    Share this reference with your deployment administrator for
                    approval. Return here on the same browser to set your
                    password.
                  </p>
                  <button
                    onClick={() => navigator.clipboard.writeText(reference!)}
                  >
                    Copy reference
                  </button>
                </div>
              )}
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  B(true);
                  fail("");
                  try {
                    const r = await api({
                      op: start.setup ? "setup" : "login",
                      ...form(e.currentTarget),
                    });
                    if (r.challenge) C(true);
                    else location.replace("/admin");
                  } catch (err) {
                    fail((err as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                {start.setup && (
                  <label>
                    Full name
                    <input name="name" maxLength={120} required />
                  </label>
                )}
                <Username />
                <Password current={!start.setup} />
                {challenge && <Code />}
                <button className="primary" disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : start.setup
                      ? "Activate account"
                      : challenge
                        ? "Verify and sign in"
                        : "Sign in"}
                  <ArrowRight />
                </button>
              </form>
            </>
          )}
        </section>
        <small>
          <LockKeyhole size={15} /> Private access for family administrators
        </small>
      </div>
    </main>
  );
}
function Overview(c: Controls) {
  const { data, go } = c,
    people = data.people.filter((p) => !p.archived);
  return (
    <>
      <Title title="Overview">
        {can(data, "Member requests") && (
          <button onClick={() => go("requests")}>
            <Mail />
            Shared requests
          </button>
        )}
        {can(data, "Registry") && (
          <button className="primary" onClick={() => go("new")}>
            <Plus />
            Add member
          </button>
        )}
      </Title>
      {can(data, "Registry") && (
        <div className="metrics">
          {(
            [
              ["Family members", people.length, "registry", Users],
              [
                "Founding ancestors",
                people.filter((p) => p.founder).length,
                "tree",
                Network,
              ],
              ...(can(data, "Member accounts")
                ? [
                    [
                      "Active accounts",
                      people.filter((p) => p.account?.active).length,
                      "accounts",
                      KeyRound,
                    ] as const,
                  ]
                : []),
            ] as const
          ).map(([label, value, path, Icon]) => (
            <button key={label} onClick={() => go(path)}>
              <span className="row">
                <Icon />
                {label}
              </span>
              <strong>{value}</strong>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
      <div className="panel">
        <div className="bar">
          <h2>Recent activity</h2>
          <button onClick={() => go("activity")}>
            View all
            <ArrowRight />
          </button>
        </div>
        <Events {...c} summary />
      </div>
    </>
  );
}
export default function AdminPage() {
  const [data, D] = useState<Workspace | Start | null>(null),
    [route, P] = useState("overview"),
    [menu, M] = useState(false),
    [error, fail] = useState(""),
    [busy, B] = useState(false),
    [toast, T] = useState(""),
    [dark, K] = useState(false);
  useEffect(() => {
    const update = () => {
      P(location.hash.slice(1) || "overview");
      if (location.hash === "#activity")
        api()
          .then(D)
          .catch((e) => fail(e.message));
      M(false);
      window.scrollTo(0, 0);
    };
    update();
    window.addEventListener("hashchange", update);
    api()
      .then(D)
      .catch((e) => fail(e.message));
    const theme = localStorage.getItem("tc-mode") === "dark";
    document.documentElement.dataset.mode = theme ? "dark" : "light";
    queueMicrotask(() => K(theme));
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => T(""), 3000);
    return () => clearTimeout(id);
  }, [toast]);
  function go(path: string) {
    fail("");
    M(false);
    location.hash = path;
  }
  async function run(
    b: Record<string, unknown>,
    to?: string,
  ): Promise<Result | undefined> {
    if (busy) return;
    fail("");
    B(true);
    try {
      const r = await api(b);
      if (b.op === "logout") {
        location.replace("/admin");
        return;
      }
      if (b.op !== "enroll") {
        const fresh = await api();
        D(fresh);
        if (!fresh.me) return;
        if (to) go(to === "saved" ? "member/" + r.id : to);
        if (b.op !== "export") T("Changes saved");
      }
      return r;
    } catch (e) {
      fail((e as Error).message);
    } finally {
      B(false);
    }
  }
  const alert = error ? (
    <div role="alert" className="flash error">
      {error}
      <button className="icon" aria-label="Dismiss" onClick={() => fail("")}>
        <X />
      </button>
    </div>
  ) : toast ? (
    <div className="flash" role="status">
      {toast}
    </div>
  ) : null;
  if (!data)
    return (
      <main className="login">
        {error ? (
          <button onClick={() => location.reload()}>
            Unable to connect. Retry
          </button>
        ) : (
          <Brand />
        )}
      </main>
    );
  if (!data.me)
    return (
      <>
        <Login start={data} fail={fail} />
        {alert}
      </>
    );
  const c: Controls = { data, go, run, busy, fail };
  const [tab, id] = route.split("/"),
    member = data.people.find((p) => p.id === id);
  const registry = can(data, "Registry"),
    owner = data.me.owner;
  const nav = [
    ["overview", "Overview", LayoutDashboard, true],
    ["registry", "Family registry", Users, registry],
    ["tree", "Registry tree", Network, registry],
    ["welfare", "Welfare", HeartHandshake, can(data, "Welfare")],
    ["fundraising", "Fundraising", Megaphone, can(data, "Fundraising")],
    ["events", "Events", CalendarDays, can(data, "Events")],
    ["newsfeed", "Newsfeed", Newspaper, can(data, "Newsfeed")],
    [
      "network",
      "Professional network",
      BriefcaseBusiness,
      can(data, "Professional network"),
    ],
    ["requests", "Member requests", Mail, can(data, "Member requests")],
    ["notifications", "Notifications", Bell, can(data, "Notifications")],
    ["elections", "Elections", Vote, registry && can(data, "Elections")],
    [
      "accounts",
      "Member accounts",
      KeyRound,
      registry && can(data, "Member accounts"),
    ],
    ["admins", "Administrators", UserRoundCog, owner],
    ["activity", "Activity log", ScrollText, true],
    ["settings", "Family settings", Settings, owner],
    ["security", "My security", ShieldCheck, true],
  ] as const;
  const active = ["member", "new", "edit", "archives"].includes(tab)
    ? "registry"
    : tab;
  const label = nav.find((n) => n[0] === active)?.[1];
  const body =
    tab === "overview" ? (
      <Overview {...c} />
    ) : tab === "security" ? (
      <Security {...c} />
    ) : tab === "settings" && owner ? (
      <SettingsForm {...c} />
    ) : tab === "admins" && owner ? (
      <Manage {...c} />
    ) : tab === "activity" ? (
      <>
        <Title title="Activity log" />
        <section className="panel">
          <Events {...c} />
        </section>
      </>
    ) : registry &&
      (["registry", "archives"].includes(tab) ||
        (tab === "accounts" && can(data, "Member accounts"))) ? (
      <Directory {...c} tab={tab} />
    ) : tab === "welfare" && can(data, "Welfare") ? (
      <WelfareDesk />
    ) : tab === "fundraising" && can(data, "Fundraising") ? (
      <CampaignDesk />
    ) : tab === "notifications" && can(data, "Notifications") ? (
      <NotificationDesk />
    ) : tab === "requests" && can(data, "Member requests") ? (
      <RequestDesk
        owner={owner}
        registry={registry}
        accounts={can(data, "Member accounts")}
      />
    ) : tab === "network" && can(data, "Professional network") ? (
      <NetworkDesk registry={registry} canExport={can(data, "Exports")} />
    ) : tab === "newsfeed" && can(data, "Newsfeed") ? (
      <FeedDesk />
    ) : tab === "events" && can(data, "Events") ? (
      <EventDesk exportAllowed={can(data, "Exports")} />
    ) : registry && tab === "elections" && can(data, "Elections") ? (
      <Elections {...c} />
    ) : registry && tab === "tree" ? (
      <Tree {...c} focus={id} />
    ) : registry &&
      (tab === "new" || (tab === "edit" && member && !member.archived)) ? (
      <Editor {...c} member={tab === "new" ? undefined : member} />
    ) : registry && tab === "member" && member ? (
      <Details {...c} member={member} />
    ) : (
      <button onClick={() => go("overview")}>Return to overview</button>
    );
  return (
    <div className="workspace">
      {menu && (
        <button
          aria-label="Close menu"
          className="scrim"
          onClick={() => M(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <Brand data={data} />
        <p className="role">{owner ? "Super admin" : "Administration"}</p>
        <nav>
          {nav.map(
            ([path, title, Icon, visible]) =>
              visible && (
                <button
                  key={path}
                  aria-current={active === path ? "page" : undefined}
                  onClick={() => go(path)}
                >
                  <Icon />
                  {title}
                </button>
              ),
          )}
        </nav>
        <footer>
          <strong>{data.me.name}</strong>
          <p>@{data.me.username}</p>
          <button disabled={busy} onClick={() => run({ op: "logout" })}>
            <LogOut />
            Sign out
          </button>
        </footer>
      </aside>
      <main className="content">
        <div className="bar top">
          <div className="row">
            <button
              className="icon mobile"
              aria-label="Menu"
              onClick={() => M(true)}
            >
              <Menu />
            </button>
            {tab !== active && (
              <button
                className="icon"
                aria-label="Back to registry"
                onClick={() => go("registry")}
              >
                <ArrowLeft />
              </button>
            )}
            {label}
          </div>
          <button
            className="icon"
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={() => {
              const mode = dark ? "light" : "dark";
              localStorage.setItem("tc-mode", mode);
              document.documentElement.dataset.mode = mode;
              K(!dark);
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
        <Notice.Provider value={error}>
          <div key={route}>{body}</div>
        </Notice.Provider>
        {alert}
      </main>
    </div>
  );
}
