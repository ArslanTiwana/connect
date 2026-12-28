import Notifications, { NotificationBanner } from "@/components/Notifications";
import type { Notice } from "../../../notifications";
import Requests from "@/components/Requests";
import {
  ProfessionalNetwork,
  WorkSummary,
} from "@/components/ProfessionalNetwork";
import { Newsfeed } from "@/components/Newsfeed";
import { FamilyEvents } from "@/components/FamilyEvents";
import { listen } from "@/lib/event-device";
import Campaigns from "@/components/Campaigns";
import WelfareFunds from "@/components/WelfareFunds";
import { remember, restore } from "@/lib/credentials";
import Elections from "@/components/Elections";
import { useState, useEffectEvent, useEffect, type ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ScrollView,
  Image,
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Modal,
  BackHandler,
  AppState,
} from "react-native";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { Action, Card, typography } from "@/components/ui";
import { Face, Field, Row, Copy, Entry } from "@/components/MemberUI";
import Icon from "@/components/Icon";
import type { IconName } from "@/components/icon-types";
import FamilyScreen from "@/components/Family";
import {
  request,
  observeAccess,
  browserSession,
  MemberError,
  type Reply,
} from "@/lib/member";
import { type Person, direction, other } from "../../../family-graph";
import {
  type ContactKey,
  type MemberHome,
  type MemberModules,
  memberModules,
  type Details,
  type Preferences,
  type PublicProfile,
  type Audience,
  fields,
  audiences,
  displayName,
} from "../../../member-profile";

type Page =
  | "login"
  | "expired"
  | "offline"
  | "restricted"
  | "notifications"
  | "requests"
  | "network"
  | "feed"
  | "events"
  | "fundraising"
  | "welfare"
  | "elections"
  | "help"
  | "failed"
  | "suspended"
  | "home"
  | "tree"
  | "profile"
  | "person"
  | "more"
  | "settings"
  | "edit"
  | "privacy"
  | "name"
  | "choose"
  | "preview"
  | "account"
  | "password"
  | "language"
  | "mode"
  | "family"
  | "timeline"
  | "previewed";
const fieldIcons: Record<ContactKey, IconName> = {
  phone: "Phone",
  address: "MapPin",
  email: "Mail",
};
const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: tokens.space.sm,
} as const;
const blank: Details = {
  bio: "",
  education: "",
  occupation: "",
  phone: "",
  email: "",
  address: "",
};
type Dialog = "audience" | "logout" | "reveal" | "discard" | "";
export default function Home() {
  const { t, language, setLanguage } = useLanguage(),
    { mode, colors, setMode } = useTheme();
  const ur = language === "romanUrdu",
    tr = (en: string, roman: string) => (ur ? roman : en);
  const [notificationStart, start] = useState(""),
    [targetNotice, setTargetNotice] = useState<Notice>();
  const [postId, postSet] = useState("");
  const [invite, inviteSet] = useState(""),
    [pendingInvite, queueInvite] = useState("");
  useEffect(() => listen(queueInvite), []);
  const [requestStart, requestSet] = useState<"" | "Deactivate" | "Complaint">(
    "",
  );
  const [networkTarget, setTarget] = useState("");
  const [user, U] = useState(""),
    [pass, P] = useState(""),
    [current, C] = useState(""),
    [confirm, K] = useState("");
  const [loading, setLoading] = useState(true),
    [attempt, retry] = useState(0);
  const [audience, selectAudience] = useState<Audience>("Hidden");
  const [home, H] = useState<MemberHome>(),
    [token, setToken] = useState("");
  const [stack, nav] = useState<Page[]>(["login"]),
    page = stack.at(-1)!;
  const [photo, setPhoto] = useState<string>();
  const [person, V] = useState<PublicProfile>(),
    [viewer, W] = useState(""),
    [query, Q] = useState("");
  const [draft, D] = useState<Details>(blank),
    [prefs, S] = useState<Preferences>(),
    [field, F] = useState<ContactKey | "extra">("phone");
  const [selected, L] = useState<string[]>([]),
    [dialog, show] = useState<Dialog>(""),
    [error, E] = useState(""),
    [notice, N] = useState("");
  const [busy, B] = useState(false),
    [root, R] = useState("");
  const tree = home?.tree,
    me = tree?.people.find((p) => p.id === tree.me);
  const everyone = tree?.people.filter((p) => p.id !== tree.me) ?? [];
  const member = (id: string) => tree?.people.find((p) => p.id === id);
  const label = (p: Person) => displayName(p, ur);
  const hidden = tr("Hidden", "Makhfi"),
    privacy = tr("Privacy", "Raazdari"),
    preview = tr("Preview profile", "Profile ka jaiza"),
    account = tr("Account", "Account"),
    security = tr("Change password", "Password badlein");
  const namePhoto = tr("Name and photo", "Naam aur tasveer"),
    relatives = tr("Family members", "Khandan ke afraad"),
    timeline = tr("Life timeline", "Zindagi ke marahil");
  const save = tr("Save changes", "Mehfooz karein"),
    cancel = tr("Cancel", "Mansookh karein"),
    more = tr("More", "Mazeed");
  const labels: Record<keyof Details, string> = {
    bio: tr("Biography", "Taaruf"),
    education: tr("Education", "Taleem"),
    occupation: tr("Occupation", "Pesha"),
    phone: tr("Phone number", "Phone number"),
    email: "Email",
    address: tr("Address", "Pata"),
  };
  const modes: Record<Audience, string> = {
    Hidden: hidden,
    "Close relatives": tr(
      "Approved close relatives",
      "Manzoor shuda qareebi rishtedaar",
    ),
    "Selected members": tr("Selected members", "Chunay huay afraad"),
    Everyone: tr("All members", "Tamam afraad"),
  };
  const lookup = tr("Search by name", "Naam se talash karein");
  const titles: Record<Page, string> = {
    login: t.welcome,
    restricted: tr("Access restricted", "Rasai band hai"),
    offline: tr("Connection lost", "Rabita toot gaya"),
    expired: tr("Session expired", "Session khatam ho gaya"),
    help: tr("Reset your password", "Password reset karein"),
    failed: tr("Sign-in failed", "Sign in nahi hua"),
    suspended: tr("Account suspended", "Account moattal hai"),
    home: t.welcome + ", " + (me?.name.split(" ")[0] || ""),
    profile: t.profile,
    notifications: tr("Notifications", "Ittilaat"),
    requests: tr("My requests", "Meri darkhwastein"),
    network: tr("Professional network", "Pesha war rabtay"),
    feed: tr("Family updates", "Khandani khabrein"),
    events: tr("Family events", "Khandani taqreebat"),
    fundraising: tr("Fundraising", "Chanda muhim"),
    welfare: tr("Welfare funds", "Falah ke funds"),
    elections: tr("Presidential elections", "Sadar ka intikhab"),
    more,
    tree: "Shajra-e-Nasab",
    edit: tr("Edit profile", "Profile badlein"),
    privacy,
    name: namePhoto,
    choose:
      field === "extra"
        ? tr("Additional relatives", "Mazeed rishtedaar")
        : modes["Selected members"],
    preview,
    previewed: preview,
    person: tr("Family profile", "Khandani profile"),
    account,
    password: security,
    language: t.language,
    mode: t.appearance,
    settings: t.settings,
    family: relatives,
    timeline,
  };
  function go(next: Page, reset = false) {
    E("");
    N("");
    Q("");
    show("");
    nav((v) => (reset ? [next] : [...v, next]));
  }
  function openRequests(start: "" | "Deactivate" | "Complaint" = "") {
    requestSet(start);
    go("requests");
  }
  function openNetwork(id = "") {
    setTarget(id);
    go("network");
  }
  function openFeed(id = "") {
    postSet(id);
    if (page !== "feed") go("feed");
  }
  function openEvents(id = "") {
    inviteSet(id);
    if (page !== "events") go("events");
  }
  function openCenter(initial = "") {
    start(initial);
    if (page !== "notifications") go("notifications");
  }
  function fromNotification(n: Notice) {
    start("");
    if (n.source === "event") openEvents(n.resource);
    else if (n.source === "post") openFeed(n.resource);
    else if (n.category === "requests") openRequests();
    else {
      setTargetNotice(n);
      go(
        n.category === "campaigns"
          ? "fundraising"
          : n.category === "welfare"
            ? "welfare"
            : "elections",
      );
    }
  }
  function modulePage(next: "fundraising" | "welfare" | "elections") {
    setTargetNotice(undefined);
    go(next);
  }
  const follow = useEffectEvent((id: string) => {
    if (id.startsWith("notice:")) {
      openCenter(id.slice(7));
    } else if (id.startsWith("post:")) openFeed(id.slice(5));
    else openEvents(id);
    queueInvite("");
  });
  useEffect(() => {
    if (!home || !pendingInvite) return;
    const task = setTimeout(() => follow(pendingInvite), 0);
    return () => clearTimeout(task);
  }, [home, pendingInvite]);
  function back() {
    E("");
    Q("");
    N("");
    show("");
    nav((v) => (v.length > 1 ? v.slice(0, -1) : v));
    P("");
    K("");
    C("");
  }
  function leave() {
    if (page === "edit" || page === "choose") show("discard");
    else back();
  }
  function clear(
    next: "login" | "expired" | "restricted" | "suspended" = "login",
  ) {
    setTargetNotice(undefined);
    setTarget("");
    start("");
    requestSet("");
    postSet("");
    inviteSet("");
    queueInvite("");
    void remember("");
    setToken("");
    H(undefined);
    setPhoto(undefined);
    V(undefined);
    W("");
    D(blank);
    S(undefined);
    L([]);
    R("");
    P("");
    C("");
    K("");
    U("");
    go(next, true);
  }
  function update(r: Reply) {
    if (!r.tree || !r.owner) throw new Error();
    H({
      tree: r.tree,
      modules: r.modules ?? memberModules([], false),
      networkEnabled: r.networkEnabled,
      notificationsEnabled: r.notificationsEnabled,
      requestsEnabled: r.requestsEnabled,
      owner: r.owner,
      policy: r.policy,
      family: r.family,
      logo: r.logo,
      expires: r.expires,
    });
    if (r.view && browserSession()) setToken(r.view);
    if (r.token) {
      setToken(r.token);
      void remember(r.token);
    }
  }
  async function run(body: Record<string, unknown>, done: (r: Reply) => void) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const r = await request(body, token, home?.expires);
      done(r);
    } catch (e) {
      const reason = e instanceof MemberError ? e.message : "offline";
      if (reason === "expired") {
        clear("expired");
      } else if (reason === "restricted") {
        clear("restricted");
      } else if (reason === "suspended") {
        clear("suspended");
      } else if (
        reason === "credentials" ||
        (reason === "invalid" && body.username)
      ) {
        P("");
        go("failed");
      } else if (reason === "current")
        E(
          tr("Check your current password.", "Maujooda password check karein."),
        );
      else if (reason === "invalid")
        E(
          tr(
            "Check your entries and email address.",
            "Maloomat aur email check karein.",
          ),
        );
      else if (reason === "conflict")
        E(
          tr(
            "This record changed. Go home, refresh and try again.",
            "Record badal gaya hai. Home par refresh karein aur dobara koshish karein.",
          ),
        );
      else if (reason === "limit")
        E(
          tr(
            "Too many attempts. Try again in ten minutes.",
            "Das minute baad koshish karein.",
          ),
        );
      else if (reason === "unavailable")
        E(
          tr(
            "Access is unavailable. Contact administration.",
            "Rasai band hai. Intizamiya se rabta karein.",
          ),
        );
      else
        E(
          tr(
            "Connection lost. Check your connection and try again.",
            "Connection check kar ke dobara koshish karein.",
          ),
        );
    } finally {
      B(false);
    }
  }
  function sessionEnded() {
    clear("expired");
  }
  const expired = useEffectEvent(sessionEnded);
  const startupError = useEffectEvent((reason: string, hadToken: boolean) => {
    if (reason === "expired") clear(hadToken ? "expired" : "login");
    else if (reason === "restricted") clear("restricted");
    else go("offline", true);
  });
  function withAccess(h: MemberHome, modules: MemberModules): MemberHome {
    return {
      ...h,
      modules,
      networkEnabled: modules.network,
      requestsEnabled: modules.requests,
      notificationsEnabled: modules.notifications,
    };
  }
  const accessChanged = useEffectEvent(
    (reason: "restricted" | "disabled", op: unknown) => {
      if (reason === "restricted") return clear("restricted");
      const key = op === "governance" ? "elections" : String(op);
      H((h) => {
        if (!h || !Object.hasOwn(h.modules, key)) return h;
        const modules = { ...h.modules, [key]: false };
        return withAccess(h, modules);
      });
    },
  );
  useEffect(() => {
    if (!token) return;
    return observeAccess(token, (reason, op) => accessChanged(reason, op));
  }, [token]);
  useEffect(() => {
    let live = true;
    let hadToken = false;
    restore()
      .then(async (saved) => {
        if (!live || (!saved && !browserSession())) return;
        hadToken = !!saved;
        // Retry only the read-only startup check. User actions must never be replayed.
        const checkSession = () => request({ op: "home" }, saved || "");
        const r = await checkSession().catch((e: unknown) => {
          if (e instanceof MemberError && e.message === "offline" && live) {
            return checkSession();
          }
          throw e;
        });
        if (live) {
          update(r);
          if (saved) setToken(saved);
          go("home", true);
        }
      })
      .catch((e) => {
        if (live) startupError(e.message, hadToken);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  function refresh() {
    void run({ op: "home" }, (r) => {
      update(r);
      N(tr("Family records refreshed.", "Khandani record taza ho gaya."));
    });
  }
  const resume = useEffectEvent(async () => {
    if (!home || busy) return;
    if (page === "home") return refresh();
    // Recheck the session without overwriting unsaved edits or their version.
    try {
      const { modules } = await request({ op: "access" }, token, home.expires);
      if (modules) H((h) => (h === home ? withAccess(h, modules) : h));
    } catch (e) {
      if (e instanceof MemberError && e.message === "expired") sessionEnded();
    }
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (dialog) {
        show("");
        return true;
      }
      if (stack.length <= 1) return false;
      if (!busy) leave();
      return true;
    });
    return () => sub.remove();
  });
  useEffect(() => {
    if (!home) return;
    const timer = setTimeout(
      () => {
        expired();
      },
      Math.max(0, home.expires - Date.now()),
    );
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        if (home.expires <= Date.now()) expired();
        else void resume();
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [home, page]);
  function inspect(id: string, as = false) {
    if (!as && id === tree?.me) {
      go("profile");
      return;
    }
    void run(
      as ? { op: "preview", viewer: id } : { op: "profile", id },
      (r) => {
        if (!r.profile) throw Error();
        V(r.profile);
        W(as ? id : "");
        go(as ? "previewed" : "person");
      },
    );
  }
  function openTree(id = tree?.me) {
    R(id || "");
    go("tree");
  }
  function saved(r: Reply, page: "privacy" | "profile" | "account") {
    update(r);
    S({
      contact: r.owner.contact,
      visible: r.owner.visible,
      extra: r.owner.extra,
    });
    D(blank);
    C("");
    K("");
    P("");
    Q("");
    show("");
    nav((v) => v.slice(0, v.lastIndexOf(page) + 1));
    N(
      page === "account"
        ? tr(
            "Password changed. Other devices have been signed out.",
            "Password badal gaya. Doosri devices par sign out ho gaya.",
          )
        : tr("Changes saved.", "Tabdeeliyan mehfooz ho gayi hain."),
    );
  }
  function privacyPage() {
    if (!home) return;
    const { contact, extra, visible } = home.owner;
    S({ contact, extra, visible });
    go("privacy");
  }
  function savePrefs(next: Preferences) {
    void run(
      { op: "privacy", updated: home!.owner.updated, preferences: next },
      (r) => saved(r, "privacy"),
    );
  }
  function choose(key: ContactKey | "extra") {
    F(key);
    L(
      (key === "extra" ? prefs!.extra : prefs!.contact[key].selected).filter(
        (id) => member(id),
      ),
    );
    go("choose");
  }
  function access(mode: Audience, ids: string[] = []) {
    if (!prefs || field === "extra") return;
    if (mode === "Selected members" && !ids.length) {
      choose(field);
      return;
    }
    savePrefs({
      ...prefs,
      contact: { ...prefs.contact, [field]: { mode, selected: ids } },
    });
  }
  function menu(
    title: string,
    icon: IconName,
    onPress: () => void,
    detail?: string,
  ) {
    return <Row {...{ title, icon, onPress, detail }} />;
  }
  const matches = everyone.filter((p) =>
    label(p).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function picker(action: (id: string) => void, check = false) {
    return (
      <>
        <Field label={lookup} value={query} onChangeText={Q} />
        {!matches.length && (
          <Copy kind="small">
            {tr("No matching relatives.", "Koi rishtedaar nahi mila.")}
          </Copy>
        )}
        {matches.map((p) => (
          <Row
            key={p.id}
            title={label(p)}
            face={p}
            detail={
              everyone.some((q) => q.id !== p.id && q.name === p.name)
                ? p.id.slice(0, 5)
                : p.born.slice(0, 4)
            }
            chosen={check ? selected.includes(p.id) : undefined}
            onPress={() => action(p.id)}
          />
        ))}
      </>
    );
  }
  useEffect(() => {
    let live = true;
    if (page === "profile" && me)
      request({ op: "profile", id: me.id }, token)
        .then((r) => {
          if (live) setPhoto(r.profile?.photo);
        })
        .catch((e) => {
          if (live && e.message === "expired") expired();
        });
    return () => {
      live = false;
    };
  }, [me, page, token]);
  const own = home && me ? { ...me, ...home.owner, photo } : undefined;
  const viewed =
    page === "profile" || (page === "timeline" && stack.at(-2) === "profile")
      ? own
      : person;
  function summary(p: PublicProfile, as = false) {
    return (
      <>
        <View style={[row, { gap: tokens.space.md }]}>
          <Face p={p} size={68} />
          <View style={{ flex: 1 }}>
            <Copy kind="title">{label(p)}</Copy>
            <Copy kind="small">
              {p.restricted
                ? tr(
                    "Name and photo are private",
                    "Naam aur tasveer makhfi hain",
                  )
                : p.occupation || tr("Family member", "Khandan ka fard")}
            </Copy>
          </View>
        </View>
        {p.restricted ? null : (
          <>
            <Entry label={labels.bio} value={p.bio} />
            <Entry label={labels.education} value={p.education} />
            {fields.map((k) => (
              <Entry
                key={k}
                label={labels[k]}
                value={
                  p[k] ||
                  (as
                    ? home?.owner[k]
                      ? hidden
                      : tr("Not provided", "Darj nahi kiya")
                    : "")
                }
              />
            ))}
          </>
        )}
      </>
    );
  }
  const profileMenu = (
    <>
      {home?.notificationsEnabled &&
        menu(titles.notifications, "Bell", () => openCenter())}
      {home?.modules.welfare &&
        menu(titles.welfare, "HeartHandshake", () => modulePage("welfare"))}
      {home?.modules.fundraising &&
        menu(titles.fundraising, "Megaphone", () => modulePage("fundraising"))}
      {home?.modules.feed && menu(titles.feed, "BookOpen", () => openFeed())}
      {home?.requestsEnabled &&
        menu(titles.requests, "Mail", () => openRequests())}
      {home?.networkEnabled &&
        menu(titles.network, "BriefcaseBusiness", () => openNetwork())}
      {home?.modules.events &&
        menu(titles.events, "CalendarDays", () => openEvents())}
      {home?.modules.elections &&
        menu(titles.elections, "ShieldCheck", () => modulePage("elections"))}
      {menu(t.profile, "UserRound", () => go("profile"))}
      {menu(relatives, "UsersRound", () => go("family"))}
      {menu(privacy, "ShieldCheck", privacyPage)}
      {menu(t.settings, "Settings", () => go("settings"))}
    </>
  );
  function content(): ReactNode {
    switch (page) {
      case "expired":
      case "restricted":
      case "offline":
        return (
          <Card>
            <Icon
              name={page === "offline" ? "RefreshCw" : "LockKeyhole"}
              color={colors.coral}
              size={32}
            />
            <Copy>
              {page === "expired"
                ? tr(
                    "Sign in again to continue. Your family details have been cleared from this screen.",
                    "Dobara sign in karein. Is screen se khandani maloomat hata di gayi hain.",
                  )
                : page === "offline"
                  ? tr(
                      "We couldn’t load your family. Check your connection and try again.",
                      "Khandani record nahi khul saka. Internet check karein aur dobara koshish karein.",
                    )
                  : tr(
                      "Member access is currently paused. Contact your family administrator for help.",
                      "Filhaal members ki rasai band hai. Madad ke liye intizamiya se rabta karein.",
                    )}
            </Copy>
            {page === "offline" && (
              <Action
                label={tr("Try again", "Dobara koshish karein")}
                onPress={() => {
                  setLoading(true);
                  retry((n) => n + 1);
                }}
              />
            )}
            <Action
              secondary={page === "offline"}
              label={tr("Back to sign in", "Sign in par wapas")}
              onPress={() => go("login", true)}
            />
          </Card>
        );
      case "login":
        return (
          <>
            <Copy kind="small">{t.subtitle}</Copy>
            <Field
              label={t.username}
              autoComplete="username"
              value={user}
              maxLength={50}
              onChangeText={U}
            />
            <Field
              label={t.password}
              autoComplete="current-password"
              secureTextEntry
              maxLength={128}
              value={pass}
              onChangeText={P}
            />
            <Action
              label={busy ? t.working : t.login}
              disabled={busy || !user.trim() || !pass}
              onPress={() =>
                run({ username: user.trim(), password: pass }, (r) => {
                  update(r);
                  P("");
                  go("home", true);
                })
              }
            />
            <Action
              secondary
              label={tr("Forgot password?", "Password bhool gaye?")}
              onPress={() => go("help")}
            />
            {menu(
              t.language,
              "Globe",
              () => go("language"),
              ur ? "Roman Urdu" : "English",
            )}
          </>
        );
      case "help":
        return (
          <>
            <Copy>{t.help}</Copy>
            <Action
              label={tr("Back to sign in", "Sign in par wapas")}
              onPress={() => {
                P("");
                go("login", true);
              }}
            />
          </>
        );
      case "suspended":
        return (
          <>
            <Copy>
              {tr(
                "Contact administration to restore access. Your family record is preserved.",
                "Rasai ke liye intizamiya se rabta karein. Aap ka record mehfooz hai.",
              )}
            </Copy>
            <Action label={t.back} onPress={() => go("login", true)} />
          </>
        );
      case "failed":
        return (
          <>
            <Copy>{t.error}</Copy>
            <Action
              label={tr("Try again", "Dobara koshish karein")}
              onPress={back}
            />
            <Action
              secondary
              label={tr("Get help", "Madad")}
              onPress={() => go("help")}
            />
          </>
        );
      case "language":
        return (
          <>
            {(["en", "romanUrdu"] as const).map((key) => (
              <Row
                key={key}
                title={key === "en" ? "English" : "Roman Urdu"}
                onPress={() => {
                  setLanguage(key);
                  back();
                }}
                chosen={language === key}
              />
            ))}
          </>
        );
      case "mode":
        return (
          <>
            {(["light", "dark"] as const).map((key) => (
              <Row
                key={key}
                title={t[key]}
                onPress={() => {
                  setMode(key);
                  back();
                }}
                chosen={mode === key}
              />
            ))}
          </>
        );
    }
    if (!home || !me || !tree) return null;
    if (
      Object.hasOwn(home.modules, page) &&
      !home.modules[page as keyof typeof home.modules]
    )
      return (
        <Card>
          <Icon name="LockKeyhole" color={colors.coral} size={30} />
          <Copy kind="title">
            {tr("Module unavailable", "Yeh sahulat dastiyab nahi")}
          </Copy>
          <Copy>
            {tr(
              "This section is unavailable for your account. You can still use the rest of the app.",
              "Aap ke liye yeh hissa band hai. Baqi app istemal kar sakte hain.",
            )}
          </Copy>
          <Action
            label={tr("Back to home", "Ghar wapas")}
            onPress={() => go("home", true)}
          />
        </Card>
      );
    switch (page) {
      case "home": {
        const close = everyone.filter((p) =>
          tree.links.some((e) => other(e, me.id) === p.id),
        );
        return (
          <>
            <View
              style={{
                backgroundColor: colors.ink,
                padding: tokens.space.lg,
                borderRadius: tokens.radius.lg,
                gap: tokens.space.lg,
              }}
            >
              <View style={[row, { justifyContent: "space-between" }]}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    style={[
                      typography.body,
                      {
                        color: colors.onInk,
                        fontSize: 21,
                        fontFamily: "DM Sans SemiBold",
                      },
                    ]}
                  >
                    Shajra-e-Nasab
                  </Text>
                  <Text style={[typography.caption, { color: colors.onInk }]}>
                    {tree.people.length}{" "}
                    {tr(
                      tree.people.length === 1
                        ? "family member"
                        : "family members",
                      "khandani afraad",
                    )}
                  </Text>
                </View>
                <Icon name="Network" size={42} color={colors.onInk} />
              </View>
              <Action
                secondary
                label={tr("Explore family tree", "Shajra dekhein")}
                onPress={() => openTree()}
              />
            </View>
            <View style={[row, { justifyContent: "space-between" }]}>
              <Copy kind="title">
                {tr("Immediate family", "Qareebi khandan")}
              </Copy>
              <Pressable
                accessibilityRole="button"
                onPress={() => go("family")}
                style={{ paddingVertical: 10 }}
              >
                <Copy accent kind="bold">
                  {tr("View all", "Sab dekhein")}
                </Copy>
              </Pressable>
            </View>
            {close.length ? (
              close.slice(0, 4).map((p) => (
                <Row
                  key={p.id}
                  title={label(p)}
                  face={p}
                  detail={direction(
                    tree.links.find((e) => other(e, me.id) === p.id)!,
                    p,
                    ur,
                  )}
                  onPress={() => inspect(p.id)}
                />
              ))
            ) : (
              <Copy kind="small">
                {tr(
                  "Your linked relatives will appear here. Contact administration to update your family links.",
                  "Rishtay darj karwane ke liye intizamiya se rabta karein.",
                )}
              </Copy>
            )}
            {home?.modules.welfare &&
              menu(titles.welfare, "HeartHandshake", () =>
                modulePage("welfare"),
              )}
            {home?.modules.fundraising &&
              menu(titles.fundraising, "Megaphone", () =>
                modulePage("fundraising"),
              )}
            {home?.modules.feed &&
              menu(titles.feed, "BookOpen", () => openFeed())}
            {home?.requestsEnabled &&
              menu(titles.requests, "Mail", () => openRequests())}
            {home?.networkEnabled &&
              menu(titles.network, "BriefcaseBusiness", () => openNetwork())}
            {home?.modules.events &&
              menu(titles.events, "CalendarDays", () => openEvents())}
            {home?.modules.elections &&
              menu(titles.elections, "ShieldCheck", () =>
                modulePage("elections"),
              )}
            {menu(
              preview,
              "Eye",
              () => go("preview"),
              tr(
                "See what a relative can view",
                "Dekhein rishtedaar kya dekh sakte hain",
              ),
            )}
          </>
        );
      }
      case "notifications":
        return (
          <Notifications
            key={notificationStart}
            initial={notificationStart}
            token={token}
            expired={sessionEnded}
            navigate={fromNotification}
          />
        );
      case "requests":
        return (
          <Requests
            start={requestStart}
            token={token}
            people={home.tree.people}
            expired={sessionEnded}
          />
        );
      case "network":
        return (
          <ProfessionalNetwork
            token={token}
            initial={networkTarget}
            self={me.id}
            expired={sessionEnded}
            occupation={home.owner.occupation}
            education={home.owner.education}
          />
        );
      case "feed":
        return (
          <Newsfeed
            key={postId}
            token={token}
            initial={postId}
            expired={sessionEnded}
            invitation={openEvents}
          />
        );
      case "events":
        return (
          <FamilyEvents
            key={invite}
            token={token}
            initial={invite}
            expired={sessionEnded}
          />
        );
      case "fundraising":
        return (
          <Campaigns
            initial={
              targetNotice?.category === "campaigns"
                ? targetNotice.resource
                : undefined
            }
            token={token}
            expired={sessionEnded}
          />
        );
      case "welfare":
        return (
          <WelfareFunds
            initial={
              targetNotice?.category === "welfare"
                ? targetNotice.kind === "donation"
                  ? "donations"
                  : "requests"
                : undefined
            }
            token={token}
            expired={sessionEnded}
          />
        );
      case "elections":
        return (
          <Elections
            result={
              targetNotice?.kind === "results"
                ? targetNotice.resource
                : undefined
            }
            token={token}
            expired={sessionEnded}
            complaint={
              home.requestsEnabled ? () => openRequests("Complaint") : undefined
            }
          />
        );
      case "more":
        return profileMenu;
      case "family":
        return picker((id) => inspect(id));
      case "profile":
      case "person":
        return (
          viewed && (
            <>
              {summary(viewed)}
              {page === "profile"
                ? home.networkEnabled &&
                  menu(
                    tr("My professional profile", "Meri pesha war profile"),
                    "BriefcaseBusiness",
                    () => openNetwork(me.id),
                  )
                : person?.professional && (
                    <>
                      <WorkSummary profile={person.professional} />
                      {menu(
                        tr("Professional details", "Peshay ki tafseel"),
                        "BriefcaseBusiness",
                        () => openNetwork(viewed.id),
                      )}
                    </>
                  )}
              {page === "profile" && (
                <>
                  <Action
                    label={titles.edit}
                    onPress={() => {
                      D(
                        Object.fromEntries(
                          Object.keys(blank).map((k) => [
                            k,
                            home.owner[k as keyof Details],
                          ]),
                        ) as Details,
                      );
                      go("edit");
                    }}
                  />
                  {menu(privacy, "ShieldCheck", privacyPage)}
                  {menu(preview, "Eye", () => go("preview"))}
                </>
              )}
              {!viewed.restricted &&
                menu(timeline, "History", () => go("timeline"))}
              {menu("Shajra-e-Nasab", "Network", () => openTree(viewed.id))}
            </>
          )
        );
      case "timeline": {
        if (!viewed) return null;
        const date = (value: string) =>
          !value
            ? tr("Date unknown", "Tareekh maloom nahi")
            : value.length === 4
              ? tr("About ", "Taqreeban ") + value
              : value;
        return (
          <>
            <Copy kind="title">{label(viewed)}</Copy>
            <Entry label={tr("Birth", "Paidaish")} value={date(viewed.born)} />
            {tree.links
              .filter((e) => e.kind === "Marriage" && other(e, viewed.id))
              .sort((a, b) => a.start.localeCompare(b.start))
              .map((e, i) => (
                <Entry
                  key={i}
                  label={tr("Marriage", "Shadi")}
                  value={
                    label(member(other(e, viewed.id))!) + " — " + date(e.start)
                  }
                />
              ))}
            {viewed.deceased && (
              <Entry label={tr("Death", "Wafaat")} value={date(viewed.died)} />
            )}
          </>
        );
      }
      case "edit":
        return (
          <>
            {(
              ["bio", "education", "occupation", ...fields] as (keyof Details)[]
            ).map((k) => (
              <Field
                key={k}
                label={labels[k]}
                value={draft[k]}
                maxLength={
                  {
                    bio: 4000,
                    occupation: 150,
                    education: 200,
                    phone: 50,
                    address: 300,
                    email: 254,
                  }[k]
                }
                multiline={k === "bio" || k === "address"}
                keyboardType={
                  k === "email"
                    ? "email-address"
                    : k === "phone"
                      ? "phone-pad"
                      : "default"
                }
                onChangeText={(v) => D({ ...draft, [k]: v })}
              />
            ))}
            <Copy kind="small">
              {tr(
                "Biography, education and occupation are visible to members who can see your name. Manage contact details in Privacy.",
                "Jo afraad naam dekh sakte hain woh taaruf, taleem aur pesha bhi dekh sakte hain. Rabtay ke liye Raazdari dekhein.",
              )}
            </Copy>
            <Action
              label={save}
              onPress={() =>
                run(
                  {
                    op: "edit",
                    updated: home.owner.updated,
                    details: { ...draft, email: draft.email.trim() },
                  },
                  (r) => saved(r, "profile"),
                )
              }
            />
          </>
        );

      case "privacy":
        return (
          prefs && (
            <>
              {me.gender === "Female" &&
                menu(
                  namePhoto,
                  "UserRound",
                  () => go("name"),
                  prefs.visible
                    ? modes.Everyone
                    : tr(
                        "Family policy and selected relatives",
                        "Khandani qawaid aur chunay huay afraad",
                      ),
                )}
              {fields.map((k) => (
                <Row
                  key={k}
                  title={labels[k]}
                  detail={
                    modes[prefs.contact[k].mode] +
                    (prefs.contact[k].mode === "Selected members"
                      ? " · " +
                        prefs.contact[k].selected.filter((id) => member(id))
                          .length
                      : "")
                  }
                  icon={fieldIcons[k]}
                  onPress={() => {
                    F(k);
                    selectAudience(prefs.contact[k].mode);
                    show("audience");
                  }}
                />
              ))}
              <Copy kind="small">
                {tr(
                  "Close relatives follow the relationship types approved by your family administrator. Contact details stay hidden whenever your name is hidden.",
                  "Qareebi rishtay intizamiya tay karti hai. Naam makhfi ho to rabtay ki maloomat bhi makhfi rahe gi.",
                )}
              </Copy>
              {menu(preview, "Eye", () => go("preview"))}
            </>
          )
        );
      case "name":
        return (
          prefs && (
            <>
              <Copy>
                {tr(
                  "Your family policy allows these relatives to see your name and photo.",
                  "Khandani qawaid ke mutabiq yeh rishtedaar aap ka naam aur tasveer dekh sakte hain.",
                )}
              </Copy>
              <Copy kind="small">
                {home.policy
                  .map((k) =>
                    ur
                      ? (
                          {
                            Father: "Walid",
                            Mother: "Walida",
                            Son: "Beta",
                            Daughter: "Beti",
                            Spouse: "Shareek-e-hayat",
                            Brother: "Bhai",
                            Sister: "Behen",
                          } as Record<string, string>
                        )[k]
                      : k,
                  )
                  .join(", ") ||
                  tr(
                    "No relationship types selected",
                    "Abhi koi rishta nahi chuna gaya",
                  )}
              </Copy>
              <Row
                title={tr("Family policy", "Khandani qawaid")}
                chosen={!prefs.visible}
                onPress={() => savePrefs({ ...prefs, visible: false })}
              />
              <Row
                title={titlesForExtra()}
                detail={String(prefs.extra.filter((id) => member(id)).length)}
                onPress={() => choose("extra")}
              />
              <Row
                title={modes.Everyone}
                chosen={prefs.visible}
                onPress={() => show("reveal")}
              />
            </>
          )
        );
      case "choose":
        return (
          prefs && (
            <>
              <Copy kind="small">
                {field === "extra"
                  ? tr(
                      "Saving uses the family policy plus these people.",
                      "Khandani qawaid ke sath in afraad ko bhi rasai mile gi.",
                    )
                  : labels[field]}
              </Copy>
              <Action
                label={save + " (" + selected.length + ")"}
                disabled={field !== "extra" && !selected.length}
                onPress={() =>
                  field === "extra"
                    ? savePrefs({ ...prefs, visible: false, extra: selected })
                    : access("Selected members", selected)
                }
              />
              {picker(
                (id) =>
                  L(
                    selected.includes(id)
                      ? selected.filter((x) => x !== id)
                      : [...selected, id],
                  ),
                true,
              )}
            </>
          )
        );
      case "preview":
        return (
          <>
            <Copy>
              {tr(
                "Choose a relative to see your profile from their account.",
                "Apni profile kisi rishtedaar ki nazar se dekhne ke liye unhein chunein.",
              )}
            </Copy>
            {picker((id) => inspect(id, true))}
          </>
        );
      case "previewed":
        return (
          person && (
            <>
              <Entry
                label={tr("Viewing as", "In ki nazar se")}
                value={member(viewer) ? label(member(viewer)!) : ""}
              />
              <Card>
                {summary(person, true)}
                {person.restricted && (
                  <Copy kind="small">
                    {tr(
                      "Your biography and contact details are also hidden.",
                      "Aap ka taaruf aur rabtay ki maloomat bhi makhfi hain.",
                    )}
                  </Copy>
                )}
              </Card>
              {person.professional && (
                <WorkSummary profile={person.professional} preview />
              )}
              <Action
                secondary
                label={tr(
                  "Choose another relative",
                  "Doosra rishtedaar chunein",
                )}
                onPress={back}
              />
            </>
          )
        );
      case "settings":
        return (
          <>
            {menu(account, "AtSign", () => go("account"), home.owner.username)}
            {menu(privacy, "ShieldCheck", privacyPage)}
            {menu(
              t.language,
              "Globe",
              () => go("language"),
              ur ? "Roman Urdu" : "English",
            )}
            {home.notificationsEnabled &&
              menu(
                tr("Notification preferences", "Ittilaat ki tarjeehat"),
                "Bell",
                () => openCenter("settings"),
              )}
            {menu(t.appearance, "SunMoon", () => go("mode"), t[mode])}
            {menu(t.logout, "LogOut", () => show("logout"))}
          </>
        );
      case "account":
        return (
          <>
            <Card>
              <View style={row}>
                <Icon name="ShieldCheck" color={colors.success} />
                <Copy kind="bold">
                  {tr("Account active", "Account faal hai")}
                </Copy>
              </View>
              <Entry label={t.username} value={home.owner.username} />
              <Copy kind="small">
                {tr(
                  "Administration manages your username. Contact them for a password reset.",
                  "Username ya password reset ke liye intizamiya se rabta karein.",
                )}
              </Copy>
            </Card>
            {home.requestsEnabled &&
              menu(
                tr("Request deactivation", "Account band karne ki darkhwast"),
                "KeyRound",
                () => openRequests("Deactivate"),
              )}
            {menu(security, "KeyRound", () => {
              P("");
              C("");
              K("");
              go("password");
            })}
          </>
        );
      case "password":
        return (
          <>
            <Field
              label={tr("Current password", "Maujooda password")}
              value={current}
              onChangeText={C}
              secureTextEntry
              maxLength={128}
              autoComplete="current-password"
            />
            <Field
              label={tr("New password", "Naya password")}
              value={pass}
              onChangeText={P}
              secureTextEntry
              maxLength={128}
              autoComplete="new-password"
            />
            <Copy kind="small">
              {tr(
                "Use at least 12 characters. Changing your password signs you out on other devices.",
                "Kam az kam 12 huroof istemal karein. Password badalne se doosri devices par sign out ho jaye ga.",
              )}
            </Copy>
            <Field
              label={tr("Confirm password", "Password dobara likhein")}
              value={confirm}
              onChangeText={K}
              secureTextEntry
              maxLength={128}
              autoComplete="new-password"
            />
            {!!pass && pass === current && (
              <Copy accent>
                {tr(
                  "Choose a different password.",
                  "Mukhtalif password chunein.",
                )}
              </Copy>
            )}
            {!!confirm && confirm !== pass && (
              <Copy accent>
                {tr("Passwords do not match.", "Dono password mukhtalif hain.")}
              </Copy>
            )}
            <Action
              label={save}
              disabled={
                !current ||
                pass.length < 12 ||
                pass !== confirm ||
                pass === current
              }
              onPress={() =>
                run({ op: "password", current, password: pass }, (r) =>
                  saved(r, "account"),
                )
              }
            />
          </>
        );
      default:
        return null;
    }
  }
  function titlesForExtra() {
    return tr("Additional relatives", "Mazeed rishtedaar");
  }
  const tabs: [Page, string, IconName][] = [
    ["home", tr("Home", "Ghar"), "House"],
    ["tree", tr("Tree", "Shajra"), "Network"],
    ["profile", tr("Profile", "Profile"), "UserRound"],
    ["more", more, "Ellipsis"],
  ];
  const brand = (
    <View style={[row, { flex: 1 }]}>
      {home?.logo ? (
        <Image
          source={{ uri: home.logo }}
          resizeMode="contain"
          style={{ width: 40, height: 40, borderRadius: tokens.radius.md }}
        />
      ) : (
        <View
          style={{
            padding: 9,
            backgroundColor: colors.ink,
            borderRadius: tokens.radius.md,
          }}
        >
          <Icon name="Network" color={colors.onInk} />
        </View>
      )}
      <Copy kind="bold">{home?.family || "TiwanaConnect"}</Copy>
    </View>
  );
  const isTab = tabs.some(([key]) => key === page);
  if (loading)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          justifyContent: "center",
        }}
      >
        <View style={{ alignItems: "center", gap: tokens.space.lg }}>
          <Icon name="Network" color={colors.coral} size={44} />
          <Copy kind="title">
            {tr("Loading your family", "Khandani record khul raha hai")}
          </Copy>
          <ActivityIndicator color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  if (page === "tree" && tree)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
        <FamilyScreen
          family={tree}
          start={root}
          back={back}
          inspect={inspect}
        />
        {busy && <ActivityIndicator color={colors.coral} />}
        {error && <Action label={error} onPress={back} />}
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View
        style={{
          flex: 1,
          maxWidth: 540,
          width: "100%",
          alignSelf: "center",
          backgroundColor: colors.surface,
        }}
      >
        <View
          style={[
            row,
            {
              paddingHorizontal: tokens.space.lg,
              paddingVertical: tokens.space.md,
              borderBottomWidth: 1,
              borderBottomColor: colors.rule,
            },
          ]}
        >
          {stack.length === 1 ? (
            brand
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.back}
              disabled={busy}
              onPress={leave}
              style={[row, { flex: 1, minHeight: 44 }]}
            >
              <Icon name="ChevronLeft" color={colors.ink} />
              <Copy kind="bold">{t.back}</Copy>
            </Pressable>
          )}
          {page === "home" && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Refresh", "Taza karein")}
              disabled={busy}
              style={{ padding: 10 }}
              onPress={refresh}
            >
              <Icon name="RefreshCw" color={colors.muted} />
            </Pressable>
          )}
          {page === "login" || page === "home" || page === "more" ? (
            <Pressable
              accessibilityLabel={page === "login" ? t.appearance : t.settings}
              accessibilityRole="button"
              style={{ padding: 10 }}
              onPress={() => go(page === "login" ? "mode" : "settings")}
              disabled={busy}
            >
              <Icon
                name={page === "login" ? "SunMoon" : "Settings"}
                color={colors.ink}
              />
            </Pressable>
          ) : null}
        </View>
        <ScrollView
          key={page}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: tokens.space.lg,
            gap: tokens.space.md,
            paddingBottom: tokens.space.xxl,
          }}
        >
          <Copy kind="heading">{titles[page]}</Copy>
          {page === "home" && home && (
            <>
              {home.notificationsEnabled && (
                <NotificationBanner
                  token={token}
                  expired={sessionEnded}
                  open={() => openCenter()}
                />
              )}
            </>
          )}
          {!!notice && <Copy accent>{notice}</Copy>}
          <View pointerEvents={busy ? "none" : "auto"} style={{ gap: 12 }}>
            {content()}
          </View>
        </ScrollView>
        {busy && (
          <View style={[row, { padding: tokens.space.md }]}>
            <ActivityIndicator color={colors.coral} />
            <Copy>{tr("Please wait…", "Intizaar karein…")}</Copy>
          </View>
        )}
        {!!error && (
          <Text
            accessibilityRole="alert"
            style={[
              typography.body,
              { padding: tokens.space.md, color: colors.danger },
            ]}
          >
            {error}
          </Text>
        )}
        {home && isTab && (
          <View
            style={[
              row,
              {
                gap: 0,
                borderTopColor: colors.rule,
                borderTopWidth: 1,
                padding: tokens.space.sm,
              },
            ]}
          >
            {tabs.map(([key, title, icon]) => (
              <Pressable
                key={key}
                disabled={busy}
                accessibilityRole="tab"
                accessibilityLabel={title}
                accessibilityState={{ selected: key === page }}
                onPress={() => (key === "tree" ? openTree() : go(key, true))}
                style={{
                  flex: 1,
                  borderRadius: tokens.radius.md,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: tokens.space.sm,
                  gap: 4,
                  backgroundColor: key === page ? colors.tint : colors.surface,
                }}
              >
                <Icon
                  name={icon}
                  color={key === page ? colors.coral : colors.muted}
                />
                <Copy kind="small" accent={key === page}>
                  {title}
                </Copy>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <Modal
        transparent
        visible={!!dialog}
        animationType="none"
        onRequestClose={() => show("")}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: tokens.space.lg,
          }}
        >
          <View
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: colors.ink,
              opacity: 0.32,
            }}
          />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{
              width: "100%",
              maxWidth: 420,
              flexGrow: 0,
              backgroundColor: colors.surface,
              borderRadius: tokens.radius.lg,
            }}
            contentContainerStyle={{
              gap: tokens.space.md,
              padding: tokens.space.lg,
              backgroundColor: colors.surface,
              borderRadius: tokens.radius.lg,
            }}
          >
            {dialog === "audience" && field !== "extra" ? (
              <>
                <View style={row}>
                  <Icon name={fieldIcons[field]} color={colors.coral} />
                  <Copy kind="bold" accent>
                    {labels[field]}
                  </Copy>
                </View>
                <Copy kind="title">
                  {tr("Who can see this?", "Kaun dekh sakta hai?")}
                </Copy>
                {audiences.map((mode) => (
                  <Row
                    key={mode}
                    title={modes[mode]}
                    chosen={audience === mode}
                    onPress={() => selectAudience(mode)}
                  />
                ))}
                <Copy kind="small">
                  {audience === "Hidden"
                    ? tr(
                        "Only you and authorized administrators can view this detail.",
                        "Sirf aap aur ba-ikhtiyar intizamiya yeh dekh sakte hain.",
                      )
                    : tr(
                        "Only members who can see your name can see this detail.",
                        "Sirf woh afraad jo aap ka naam dekh sakte hain yeh maloomat dekh sakein ge.",
                      )}
                </Copy>
                <Action
                  label={
                    audience === "Selected members"
                      ? tr("Choose members", "Afraad chunein")
                      : save
                  }
                  onPress={() => {
                    show("");
                    access(audience);
                  }}
                />
              </>
            ) : (
              <>
                <Copy kind="title">
                  {dialog === "logout"
                    ? t.logout + "?"
                    : dialog === "discard"
                      ? tr("Discard changes?", "Tabdeeliyan khatam karein?")
                      : tr(
                          "Show name and photo?",
                          "Naam aur tasveer dikhayein?",
                        )}
                </Copy>
                <Copy>
                  {dialog === "logout"
                    ? tr(
                        "You can sign in again on this device.",
                        "Is device par dobara sign in kar sakte hain.",
                      )
                    : dialog === "discard"
                      ? tr(
                          "Your changes will be lost.",
                          "Tabdeeliyan mehfooz nahi hon gi.",
                        )
                      : tr(
                          "Everyone in your biradari will see both.",
                          "Biradari ke tamam afraad dono dekh sakein ge.",
                        )}
                </Copy>
                <Action
                  label={
                    dialog === "logout"
                      ? t.logout
                      : tr("Confirm", "Tasdeeq karein")
                  }
                  onPress={() => {
                    show("");
                    if (dialog === "discard") back();
                    else if (dialog === "logout")
                      void run({ op: "logout" }, () => clear());
                    else if (prefs) savePrefs({ ...prefs, visible: true });
                  }}
                />
              </>
            )}
            <Action secondary label={cancel} onPress={() => show("")} />
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
