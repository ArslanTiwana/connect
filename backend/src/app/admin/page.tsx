"use client";
import { Reports } from "./reports";
import { Backup } from "./backup";
import { Relatives } from "./relatives";
import { connections, type ActionTarget } from "@/lib/registry-tools";
import { LoginReceipt, type CreatedLogin } from "./member-access";
import NotificationDesk from "./notifications";
import { RequestDesk } from "./requests";
import { NetworkDesk } from "./network";
import { FeedDesk } from "./feed";
import { EventDesk } from "./events";
import { useEffect, useState } from "react";
import {
  Link2,
  GitFork,
  UserPlus,
  Mail,
  Bell,
  Users,
  LayoutDashboard,
  PanelsTopLeft,
  FileSpreadsheet,
  Shield,
  DatabaseBackup,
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
  const { linked, parents } = connections(people, data.links);
  const accounts = can(data, "Member accounts"),
    percentage = people.length
      ? Math.round((linked.size / people.length) * 100)
      : 0;
  const rows = [
    {
      label: "No connections",
      count: people.length - linked.size,
      icon: Link2,
      route: "registry/unlinked",
      detail: "Add a relative or connect an existing record.",
    },
    {
      label: "One biological parent",
      count: people.filter((p) => parents.get(p.id) === 1).length,
      icon: GitFork,
      route: "registry/single",
      detail: "Add the other parent when known.",
    },
    ...(accounts
      ? [
          {
            label: "Without an account",
            count: people.filter((p) => !p.account).length,
            icon: UserPlus,
            route: "accounts/unregistered",
            detail: "Create sign-in details for members who need access.",
          },
        ]
      : []),
  ];
  return (
    <>
      <Title title="Overview">
        <button onClick={() => go("modules")}>
          <PanelsTopLeft />
          All modules
        </button>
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
      {can(data, "Registry") ? (
        <div className="overview-panels">
          <section className="panel stack">
            <div className="bar">
              <h2>Family connections</h2>
              <Network />
            </div>
            <div
              className="coverage-ring"
              style={{
                background:
                  "conic-gradient(var(--coral) " +
                  percentage +
                  "%, var(--wash) 0)",
              }}
            >
              <div>
                <strong>{percentage}%</strong>
                <small>Connected</small>
              </div>
            </div>
            <p>
              {people.length ? (
                <>
                  <strong>
                    {linked.size} of {people.length}
                  </strong>{" "}
                  family members have at least one recorded connection.
                </>
              ) : (
                "Add your first family member to start the tree."
              )}
            </p>
            <button onClick={() => go(people.length ? "tree" : "new")}>
              {people.length ? "Open family tree" : "Add founding member"}
              <ArrowRight />
            </button>
          </section>
          <section className="panel stack">
            <h2>Registry shortcuts</h2>
            {rows.map(({ label, count, icon: Icon, route, detail }) => (
              <button
                className="registry-shortcut"
                onClick={() => go(route)}
                key={label}
              >
                <span className="shortcut-icon">
                  <Icon />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{detail}</small>
                </span>
                <strong>{count}</strong>
                <ChevronRight />
              </button>
            ))}
          </section>
        </div>
      ) : (
        <section className="panel stack">
          <h2>Quick access</h2>
          <div className="row">
            {[
              ["Welfare", "welfare"],
              ["Fundraising", "fundraising"],
              ["Newsfeed", "newsfeed"],
              ["Events", "events"],
              ["Notifications", "notifications"],
              ["Professional network", "network"],
            ]
              .filter(([name]) => can(data, name))
              .map(([name, path]) => (
                <button key={path} onClick={() => go(path)}>
                  {name}
                  <ArrowRight />
                </button>
              ))}
            <button onClick={() => go("security")}>
              My security
              <ShieldCheck />
            </button>
          </div>
        </section>
      )}
    </>
  );
}
// These destinations share a single Next.js page. Hash changes also support browser Back.
function openSection(path: string) {
  window.location.hash = path;
}
export default function AdminPage() {
  const [target, open] = useState<ActionTarget>(),
    [receipt, provide] = useState<CreatedLogin>();
  const [data, D] = useState<Workspace | Start | null>(null),
    [route, P] = useState("overview"),
    [menu, M] = useState(false),
    [error, fail] = useState(""),
    [busy, B] = useState(false),
    [toast, T] = useState(""),
    [dark, K] = useState(false);
  useEffect(() => {
    const update = () => {
      open(undefined);
      P(location.hash.slice(1) || "overview");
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
    openSection(path);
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
        const credentials =
          b.op === "save"
            ? b.account
            : b.op === "account" && (b.createOnly || b.password)
              ? b
              : undefined;
        if (
          credentials &&
          typeof credentials === "object" &&
          "username" in credentials &&
          "password" in credentials &&
          data?.me
        ) {
          const id = b.id;
          const name =
            b.op === "save"
              ? (b.profile as { name: string }).name
              : data.people.find((p) => p.id === id)?.name;
          open(undefined);
          provide({
            name: name || "Member",
            reset: b.op === "account" && !b.createOnly,
            username: String(credentials.username).trim().toLowerCase(),
            password: String(credentials.password),
          });
        }
        try {
          const fresh = await api();
          D(fresh);
          if (!fresh.me) {
            provide(undefined);
            return;
          }
        } catch {
          if (
            b.op === "save" ||
            b.op === "account" ||
            b.op === "relationships"
          ) {
            fail("Saved. Refresh to load the updated records.");
            if (b.op === "save" && to === "saved")
              openSection("member/" + r.id);
            return r;
          }
          throw new Error("Refresh to load the latest records.");
        }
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
  const c: Controls = {
    data,
    go,
    run,
    busy,
    fail,
    relatives: (id, mode, reveal) => {
      fail("");
      open({ id, mode, reveal });
    },
  };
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
    ["reports", "Reports and exports", FileSpreadsheet, can(data, "Exports")],
    ["super", "Super admin", Shield, owner],
    ["admins", "Administrators", UserRoundCog, owner],
    [
      "activity",
      "Activity log",
      ScrollText,
      !data.family.disabled.includes("Activity log"),
    ],
    ["settings", "Family settings", Settings, owner],
    ["backup", "Manual backup", DatabaseBackup, owner],
    ["security", "My security", ShieldCheck, true],
  ] as const;
  const active = ["member", "new", "edit", "archives"].includes(tab)
    ? "registry"
    : tab;
  const label = nav.find((n) => n[0] === active)?.[1];
  const body =
    tab === "overview" ? (
      <Overview {...c} />
    ) : tab === "modules" || (tab === "super" && owner) ? (
      <>
        <Title
          title={tab === "super" ? "Super admin" : "Administration modules"}
        />
        {tab === "super" ? (
          <section className="panel stack">
            <h2>{data.family.name}</h2>
            <p>Manage access, family preferences and recovery.</p>
            {(
              [
                [
                  "admins",
                  "Administrators",
                  "Independent accounts and permission groups",
                  UserRoundCog,
                ],
                [
                  "settings/branding",
                  "Family branding",
                  "Family name and logo",
                  Settings,
                ],
                [
                  "settings/modules",
                  "Module availability",
                  "Pause or restore family features",
                  PanelsTopLeft,
                ],
                [
                  "settings/policy",
                  "Default identity policy",
                  "Name, photograph and close-relative rules",
                  Shield,
                ],
                [
                  "backup",
                  "Manual backup",
                  "Create a family recovery file",
                  DatabaseBackup,
                ],
              ] as const
            ).map(([path, title, detail, Icon]) => (
              <button
                key={path}
                className="report-item"
                onClick={() => go(path)}
              >
                <Icon />
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </section>
        ) : (
          <div className="module-grid">
            {nav.map(
              ([path, title, Icon, visible]) =>
                visible &&
                path !== "overview" && (
                  <button
                    className="report-item"
                    key={path}
                    onClick={() => go(path)}
                  >
                    <Icon />
                    <strong>{title}</strong>
                    <ChevronRight />
                  </button>
                ),
            )}
          </div>
        )}
      </>
    ) : tab === "reports" && can(data, "Exports") ? (
      <Reports {...c} selection={id} />
    ) : tab === "backup" && owner ? (
      <Backup {...c} />
    ) : tab === "security" ? (
      <Security {...c} />
    ) : tab === "settings" && owner ? (
      <SettingsForm {...c} section={id} />
    ) : tab === "admins" && owner ? (
      <Manage {...c} />
    ) : tab === "activity" && !data.family.disabled.includes("Activity log") ? (
      <>
        <Title title="Activity log" />
        <section className="panel">
          <Events {...c} />
        </section>
      </>
    ) : registry &&
      (["registry", "archives"].includes(tab) ||
        (tab === "accounts" && can(data, "Member accounts"))) ? (
      <Directory {...c} tab={tab} filter={id} />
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
            {tab === "modules" ? "All modules" : label}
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
          {registry && target && (
            <Relatives
              {...c}
              target={target}
              close={() => {
                open(undefined);
                fail("");
              }}
            />
          )}
          {receipt && can(data, "Member accounts") && (
            <LoginReceipt login={receipt} close={() => provide(undefined)} />
          )}
        </Notice.Provider>
        {alert}
      </main>
    </div>
  );
}
