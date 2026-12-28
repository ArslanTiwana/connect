import { useEffect, useEffectEvent, useState, useRef } from "react";
import {
  View,
  Modal,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Switch,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tokens, useTheme } from "@/theme";
import { useLanguage } from "@/i18n";
import { request } from "@/lib/member";
import { device } from "@/lib/event-device";
import { Card, Action } from "./ui";
import { Copy, Row } from "./MemberUI";
import Icon from "./Icon";
import {
  categoryModule,
  type Center,
  type Notice,
  type Preferences,
} from "../../../notifications";

const icons = {
  elections: "ShieldCheck",
  custom: "Mail",
  regular: "CalendarDays",
  urgent: "Bell",
  welfare: "HeartHandshake",
  requests: "Mail",
  campaigns: "Wallet",
  announcements: "Megaphone",
} as const;
type Tr = (en: string, roman: string) => string;
const labels = (t: Tr) => ({
  push: t("Mobile push", "Mobile par ittila"),
  inbox: t("In-app notifications", "App mein ittilaat"),
  elections: t("Elections", "Intikhabat"),
  custom: t("Administration", "Intizamiya"),
  regular: t("Events and reminders", "Taqreebat aur yaad dehani"),
  urgent: t("Janazah priority alerts", "Janazay ki fori ittilaat"),
  welfare: t("Welfare", "Falah"),
  requests: t("Request updates", "Darkhwaston ki ittilaat"),
  campaigns: t("Fundraising", "Chanda muhim"),
  announcements: t("Official announcements", "Rasmi elanaat"),
});
function heading(n: Notice, t: Tr) {
  if (n.title) return n.title;
  const names: Record<string, string> = {
    processed: t("A request was processed", "Aik darkhwast par karwai ho gayi"),
    nominations: t("Nominations are open", "Naamzadgi shuru ho gayi"),
    voting: t("Voting is open", "Voting shuru ho gayi"),
    results: t(
      "Election results certified",
      "Intikhabi nataij ki tasdeeq ho gayi",
    ),
    donation: t("Contribution updated", "Atiye ki tafseel badal gayi"),
    assistance: t("A private welfare update", "Falah ki zaati khabar"),
    review: t("Your campaign was reviewed", "Aap ki muhim ka jaiza ho gaya"),
    pending: t("Contribution awaiting review", "Atiye ka jaiza lein"),
    decision: t(
      "Your contribution was reviewed",
      "Aap ke atiye ka jaiza ho gaya",
    ),
    refund: t("Refund recorded", "Wapsi darj ho gayi"),
    closed: t("Campaign ended", "Muhim khatam ho gayi"),
    announcement: t("New official announcement", "Naya rasmi elaan"),
  };
  return names[n.kind] || labels(t)[n.category];
}
function subtitle(n: Notice, t: Tr) {
  if (n.category === "urgent") return t("Priority · Janazah", "Fori · Janazah");
  if (n.source !== "event") return labels(t)[n.category];
  return n.kind.startsWith("Reminder")
    ? t("Event reminder", "Yaad dehani")
    : n.kind === "Updated"
      ? t("Invitation updated", "Dawat mein tabdeeli")
      : n.kind === "Cancelled"
        ? t("Event cancelled", "Taqreeb mansookh")
        : t("New invitation", "Nayi dawat");
}
const line = {
  flexDirection: "row",
  alignItems: "center",
  gap: tokens.space.sm,
} as const;
async function call(token: string, change: Record<string, unknown>) {
  const c = (await request({ op: "notifications", change }, token))
    .notifications;
  if (!c) throw Error("offline");
  return c;
}
function useUpdates(
  token: string,
  expired: () => void,
  initial = "",
  navigate?: (n: Notice) => void,
) {
  const [data, set] = useState<Center>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [detail, show] = useState<Notice>();
  const working = useRef(false),
    sequence = useRef(0);
  function handle(e: Error) {
    if (e.message === "expired") expired();
    else fail(e.message || "offline");
  }
  async function change(a: Record<string, unknown>, quiet = false) {
    if (working.current) return;
    const seq = ++sequence.current;
    if (!quiet) {
      working.current = true;
      wait(true);
      fail("");
    }
    try {
      const r = await call(token, a);
      if (seq !== sequence.current) return;
      set(r);
      if (a.op === "open") {
        if (!r.opened) fail("missing");
        else if (r.opened.category === "custom") show(r.opened);
        else navigate?.(r.opened);
      }
      return r;
    } catch (e) {
      if (seq === sequence.current && !quiet) handle(e as Error);
    } finally {
      if (!quiet && seq === sequence.current) {
        wait(false);
        working.current = false;
      }
    }
  }
  const refresh = useEffectEvent((start: boolean) => {
    if (start && initial && initial !== "settings")
      void change({ op: "open", source: "notice", id: initial });
    else void change({ op: "read" }, !start);
  });
  const invalidate = useEffectEvent(() => {
    sequence.current++;
    working.current = false;
  });
  useEffect(() => {
    const first = setTimeout(() => refresh(true), 0);
    const resume = () => {
      if (AppState.currentState === "active") refresh(false);
    };
    const id = setInterval(resume, 30000),
      sub = AppState.addEventListener("change", resume);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      sub.remove();
      invalidate();
    };
  }, [token, initial]);
  return { data, error, fail, busy, detail, show, change, handle };
}
function useWords() {
  const ur = useLanguage().language === "romanUrdu";
  return (en: string, roman: string) => (ur ? roman : en);
}
type Props = { token: string; expired: () => void };
export function NotificationBanner({
  token,
  open,
  expired,
}: Props & { open: () => void }) {
  const { data } = useUpdates(token, expired),
    t = useWords();
  const unread = data?.items.filter((n) => !n.read) || [],
    priority = unread.find((n) => n.category === "urgent");
  return (
    <Row
      title={t("Notifications", "Ittilaat")}
      icon="Bell"
      onPress={open}
      detail={
        priority
          ? t("Priority · Janazah", "Fori · Janazah") + " · " + priority.title
          : unread.length
            ? unread.length +
              t(" unread", " nayi") +
              " · " +
              heading(unread[0], t)
            : data
              ? t("All caught up", "Sab parh liya")
              : undefined
      }
    />
  );
}
export default function Notifications({
  token,
  expired,
  initial,
  navigate,
}: Props & { initial: string; navigate: (n: Notice) => void }) {
  const { colors } = useTheme(),
    t = useWords(),
    names = labels(t);
  const { data, error, fail, busy, change, detail, show, handle } = useUpdates(
    token,
    expired,
    initial,
    navigate,
  );
  const [panel, view] = useState(initial === "settings" ? "settings" : ""),
    [manage, toggle] = useState(false),
    [remove, ask] = useState<Notice>(),
    [linking, link] = useState(false);
  const locked = busy || linking;
  const feedback = (
    <>
      {locked && <ActivityIndicator color={colors.coral} />}
      {!!error && (
        <Copy accent>
          {error === "missing"
            ? t(
                "This notification is no longer available.",
                "Yeh ittila ab dastiyab nahi.",
              )
            : error === "device"
              ? t(
                  "Allow notifications on this device and try again in a supported browser or app.",
                  "Is device par ittilaat ki ijazat dein aur dobara koshish karein.",
                )
              : t(
                  "Could not update notifications. Try again.",
                  "Ittilaat hasil nahi huin. Dobara koshish karein.",
                )}
        </Copy>
      )}
    </>
  );
  const refresh = () => void change({ op: "read" });
  if (!data)
    return (
      <>
        {feedback}
        {!!error && <Action label={t("Retry", "Dobara")} onPress={refresh} />}
      </>
    );
  const prefs = data.settings;
  async function connect(enable: boolean) {
    link(true);
    fail("");
    try {
      const subscription = await device(
        enable,
        async () => (await call(token, { op: "webKey" })).webKey!,
      );
      if (subscription)
        await change({
          op: enable ? "register" : "unregister",
          device: subscription,
        });
      else if (!enable) await change({ op: "unlink" });
      else fail("device");
    } catch (e) {
      if ((e as Error).message === "expired") handle(e as Error);
      else fail("device");
    } finally {
      link(false);
    }
  }
  function setting(key: keyof Preferences) {
    if (
      key !== "inbox" &&
      key !== "push" &&
      data?.disabled.includes(categoryModule[key])
    )
      return null;
    return (
      <View
        key={key}
        style={[
          line,
          { minHeight: tokens.space.xxl, justifyContent: "space-between" },
        ]}
      >
        <Copy kind="bold">{names[key]}</Copy>
        <Switch
          accessibilityLabel={names[key]}
          value={prefs[key]}
          thumbColor={prefs[key] ? colors.coral : colors.surface}
          trackColor={{ true: colors.tint, false: colors.rule }}
          ios_backgroundColor={colors.rule}
          disabled={locked}
          onValueChange={(enabled) =>
            void change({ op: "settings", key, enabled })
          }
        />
      </View>
    );
  }
  const unread = data.items.filter((n) => !n.read).length;
  const pending = !!detail || !!remove || !!panel;
  const close = () => {
    if (!locked) {
      fail("");
      show(undefined);
      ask(undefined);
      view(panel === "other" ? "settings" : "");
    }
  };
  const title = t("Notification preferences", "Ittilaat ki tarjeehat"),
    other = t("Other alerts", "Doosri ittilaat"),
    done = t("Done", "Ho gaya"),
    del = t("Delete notification", "Ittila hataein");
  const today = new Date().toDateString();
  const groups = [true, false].map((isToday) =>
    data.items.filter(
      (n) => (new Date(n.due).toDateString() === today) === isToday,
    ),
  );
  const control = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || locked}
      style={{
        minHeight: 44,
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Copy accent kind="bold">
        {label}
      </Copy>
    </Pressable>
  );
  return (
    <>
      <View
        style={[line, { justifyContent: "space-between", flexWrap: "wrap" }]}
      >
        <Copy kind="small">
          {t("Last 30 days", "Pichlay 30 din")}
          {unread ? " · " + unread + t(" unread", " nayi") : ""}
        </Copy>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={() => view("settings")}
          hitSlop={tokens.space.sm}
        >
          <Icon name="Settings" color={colors.ink} />
        </Pressable>
      </View>
      {!pending && feedback}
      <View
        style={[line, { justifyContent: "space-between", flexWrap: "wrap" }]}
      >
        {!!data.items.length &&
          control(
            t("Mark all as read", "Sab parh liya"),
            () => void change({ op: "markAll" }),
            !unread,
          )}
        {!!data.items.length &&
          control(manage ? done : t("Manage", "Intizam"), () =>
            toggle(!manage),
          )}
        {control(t("Refresh", "Taza karein"), refresh)}
      </View>
      {!data.items.length && (
        <Card>
          <Icon
            name={prefs.inbox ? "Check" : "Bell"}
            color={colors.coral}
            size={tokens.space.xl}
          />
          <Copy kind="title">
            {prefs.inbox
              ? t("All caught up", "Sab parh liya")
              : t(
                  "In-app notifications are off",
                  "App mein ittilaat band hain",
                )}
          </Copy>
          <Copy>
            {prefs.inbox
              ? t(
                  "New updates will appear here.",
                  "Nayi ittilaat yahan nazar aayengi.",
                )
              : t(
                  "Turn them on in notification preferences.",
                  "Tarjeehat mein ja kar ittilaat chalu karein.",
                )}
          </Copy>
        </Card>
      )}
      {groups.map((items, i) =>
        items.length ? (
          <View key={i} style={{ gap: tokens.space.sm }}>
            <Copy kind="bold">
              {i ? t("Earlier", "Pehle") : t("Today", "Aaj")}
            </Copy>
            {items.map((n) => (
              <Pressable
                key={n.source + n.id}
                accessibilityRole="button"
                disabled={locked}
                accessibilityLabel={(manage ? del + " · " : "") + heading(n, t)}
                onPress={() =>
                  manage
                    ? ask(n)
                    : void change({ op: "open", id: n.id, source: n.source })
                }
              >
                <Card
                  style={{
                    borderColor:
                      n.category === "urgent" && !n.read
                        ? colors.coral
                        : colors.rule,
                  }}
                >
                  <View style={line}>
                    <View
                      style={{
                        padding: tokens.space.sm,
                        backgroundColor: n.read ? colors.canvas : colors.tint,
                        borderRadius: tokens.radius.pill,
                      }}
                    >
                      <Icon
                        name={icons[n.category]}
                        size={20}
                        color={n.read ? colors.muted : colors.coral}
                      />
                    </View>
                    <View style={{ flex: 1, gap: tokens.space.xs }}>
                      <Copy kind="small" accent={!n.read}>
                        {subtitle(n, t)}
                      </Copy>
                      <Copy kind={n.read ? "body" : "bold"}>
                        {heading(n, t)}
                      </Copy>
                      <Copy kind="small">
                        {new Date(n.due).toLocaleString("en-GB", {
                          ...(i ? { day: "numeric", month: "short" } : {}),
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Copy>
                    </View>
                    {manage ? (
                      <Copy accent>{t("Delete", "Hataein")}</Copy>
                    ) : !n.read ? (
                      <View
                        style={{
                          backgroundColor: colors.coral,
                          width: tokens.space.sm,
                          height: tokens.space.sm,
                          borderRadius: tokens.radius.pill,
                        }}
                      />
                    ) : (
                      <Icon
                        name="ChevronRight"
                        color={colors.muted}
                        size={18}
                      />
                    )}
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        ) : null,
      )}
      <Row icon="Settings" title={title} onPress={() => view("settings")} />
      <Modal visible={pending} onRequestClose={close} animationType="none">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
          <ScrollView
            key={panel}
            contentContainerStyle={{
              padding: tokens.space.lg,
              gap: tokens.space.md,
            }}
          >
            <View style={[line, { justifyContent: "space-between" }]}>
              <Copy kind="title">
                {remove
                  ? del + "?"
                  : detail
                    ? names.custom
                    : panel === "other"
                      ? other
                      : title}
              </Copy>
              {control(
                panel === "other"
                  ? t("Back", "Wapas")
                  : remove
                    ? t("Cancel", "Mansookh")
                    : done,
                close,
              )}
            </View>
            {feedback}
            {remove ? (
              <>
                <Card>
                  <Copy kind="bold">{heading(remove, t)}</Copy>
                  <Copy>
                    {t(
                      "This removes only the notification. The original record stays in place.",
                      "Sirf ittila hatey gi. Asal record mehfooz rahega.",
                    )}
                  </Copy>
                </Card>
                <Action
                  disabled={locked}
                  label={del}
                  onPress={async () => {
                    if (
                      await change({
                        op: "delete",
                        source: remove.source,
                        id: remove.id,
                      })
                    ) {
                      ask(undefined);
                      toggle(false);
                    }
                  }}
                />
              </>
            ) : detail ? (
              <Card>
                <Copy kind="small">
                  {new Date(detail.due).toLocaleString("en-GB")}
                </Copy>
                <Copy kind="title">{detail.title}</Copy>
                <Copy>{detail.message}</Copy>
              </Card>
            ) : panel === "settings" ? (
              <>
                <Card>
                  {setting("inbox")}
                  {setting("push")}
                  <Copy kind="small">
                    {t(
                      "These settings apply across your devices.",
                      "Yeh tarjeehat aap ke tamam devices ke liye hain.",
                    )}
                  </Copy>
                </Card>
                <Card>
                  <Copy kind="bold">{t("This device", "Yeh device")}</Copy>
                  <Copy>
                    {data.registered
                      ? t(
                          "Registered for push notifications.",
                          "Push ittilaat ke liye darj hai.",
                        )
                      : t(
                          "Allow notifications here to receive updates outside the app.",
                          "App ke bahar ittilaat ke liye ijazat dein.",
                        )}
                  </Copy>
                  <Action
                    disabled={locked || (!prefs.push && !data.registered)}
                    secondary={data.registered}
                    label={
                      data.registered
                        ? t("Disconnect this device", "Yeh device hataein")
                        : t(
                            "Enable on this device",
                            "Is device par chalu karein",
                          )
                    }
                    onPress={() => connect(!data.registered)}
                  />
                </Card>
                <Copy kind="bold">{t("Categories", "Aqsaam")}</Copy>
                <Card>
                  {setting("announcements")}
                  {setting("elections")}
                  {setting("regular")}
                </Card>
                <Row icon="Bell" title={other} onPress={() => view("other")} />
              </>
            ) : panel === "other" ? (
              <Card>
                {setting("urgent")}
                {setting("welfare")}
                {setting("campaigns")}
                {setting("requests")}
                {setting("custom")}
              </Card>
            ) : null}
            {!!panel && !prefs.urgent && !data.disabled.includes("Events") && (
              <Card style={{ backgroundColor: colors.tint }}>
                <Copy kind="bold">
                  {t("Priority alerts off", "Fori ittilaat band hain")}
                </Copy>
                <Copy>
                  {t(
                    "You will not receive Janazah alerts until you turn them back on.",
                    "Dobara chalu karne tak Janazay ki ittilaat nahi milein gi.",
                  )}
                </Copy>
                <Action
                  disabled={locked}
                  secondary
                  label={t(
                    "Restore priority alerts",
                    "Fori ittilaat chalu karein",
                  )}
                  onPress={() =>
                    void change({
                      op: "settings",
                      key: "urgent",
                      enabled: true,
                    })
                  }
                />
              </Card>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
