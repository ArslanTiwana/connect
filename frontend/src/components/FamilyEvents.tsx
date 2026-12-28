import { useState, useEffect, useEffectEvent, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  View,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Picker from "expo-image-picker";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { request } from "@/lib/member";
import { device } from "@/lib/event-device";
import { Copy, Entry, Field, Row } from "./MemberUI";
import { Card, Action } from "./ui";
import Icon from "./Icon";
import {
  categories,
  responses,
  reminders,
  blankSlot,
  blankEvent,
  editDraft,
  nextSlot,
  start,
  status,
  slotDate,
  slotTime,
  validSlot,
  validMap,
  reminderTimes,
  recipients,
  toggle,
  type Alert,
  type CalendarData,
  type Invitation,
  type EventAction,
  type Draft,
  type FunctionSlot,
} from "../../../events";

const words: Record<string, string> = {
  Gathering: "Ijtima",
  Wedding: "Shaadi",
  Other: "Deegar",
  Upcoming: "Aanay wali",
  Past: "Guzishta",
  Cancelled: "Mansookh",
  Attending: "Shamil hoon ga/gi",
  Maybe: "Shayad",
  "Unable to attend": "Shamil nahi ho sakta/sakti",
  "No response": "Jawab baqi",
  Invited: "Dawat",
  Updated: "Tabdeeli",
  Administration: "Intizamiya",
  Reminder: "Yaad dehani",
};
const row = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "space-between" as const,
  gap: tokens.space.sm,
};
async function call(token: string, change: EventAction) {
  const data = (await request({ op: "events", change }, token)).calendar;
  if (!data) throw Error("offline");
  return data;
}
export function EventBanner({
  token,
  open,
}: {
  token: string;
  open: (id: string) => void;
}) {
  const [notice, set] = useState<Alert>(),
    ur = useLanguage().language === "romanUrdu";
  useEffect(() => {
    let live = true;
    const read = () => {
      if (AppState.currentState !== "background")
        call(token, { op: "alerts" })
          .then(({ alerts }) => {
            if (live) set(alerts.find((n) => n.urgent) || alerts[0]);
          })
          .catch(() => {
            if (live) set(undefined);
          });
    };
    read();
    const interval = setInterval(read, 45000);
    return () => {
      live = false;
      clearInterval(interval);
    };
  }, [token]);
  if (!notice) return null;
  const type = notice.kind.split(" · ")[0];
  return (
    <Row
      title={
        (notice.urgent ? "Janazah · " : "") + (ur ? words[type] || type : type)
      }
      detail={notice.title}
      onPress={() => open(notice.eventId)}
      icon="Bell"
    />
  );
}
type Page =
  | "details"
  | "form"
  | "program"
  | "slot"
  | "upload"
  | "audience"
  | "individuals"
  | "branches"
  | "review"
  | "response"
  | "remind"
  | "guests"
  | "cancel"
  | "card"
  | "alerts"
  | "settings";
export function FamilyEvents({
  token,
  initial,
  expired,
}: {
  token: string;
  initial: string;
  expired: () => void;
}) {
  const { colors } = useTheme(),
    ur = useLanguage().language === "romanUrdu",
    t = (en: string, roman: string) => (ur ? roman : en),
    local = (s: string) => (ur ? words[s] || s : s);
  const [data, set] = useState<CalendarData>(),
    [stack, nav] = useState<Page[]>([]),
    [tab, T] = useState(0),
    [key, S] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [draft, D] = useState<Draft>(blankEvent),
    [slot, L] = useState<FunctionSlot>(blankSlot),
    [index, J] = useState(-1),
    [image, I] = useState<string>(),
    [view, V] = useState(""),
    [query, Q] = useState("");
  const page = stack.at(-1),
    event = data?.events.find((e) => e.id === key),
    scope = { id: key, version: event?.version || 0 };
  const fail = useEffectEvent((e: Error) => {
    if (e.message === "expired") expired();
    else
      E(
        t(
          "Could not load invitations. Refresh or contact administration.",
          "Dawat nahi mil saki. Refresh karein ya intizamiya se rabta karein.",
        ),
      );
  });
  const missing = t(
    "This invitation is no longer available.",
    "Yeh dawat ab dastiyab nahi.",
  );
  useEffect(() => {
    let live = true;
    call(token, { op: "read" })
      .then((d) => {
        if (!live) return;
        set(d);
        if (initial) {
          if (d.events.some((e) => e.id === initial)) {
            S(initial);
            nav(["details"]);
          } else E(missing);
        }
      })
      .catch((e) => {
        if (live) fail(e);
      });
    return () => {
      live = false;
    };
  }, [token, initial, missing]);
  function clear() {
    E("");
    N("");
    Q("");
  }
  function go(p: Page, reset = false) {
    clear();
    nav((v) => (reset ? [p] : [...v, p]));
  }
  function home() {
    if (busy) return;
    clear();
    nav([]);
    S("");
    V("");
    I(undefined);
  }
  function back() {
    if (busy) return;
    if (stack.length < 2) return home();
    clear();
    nav((v) => v.slice(0, -1));
  }
  function choose(e: Invitation) {
    S(e.id);
    V("");
    go("details", true);
  }
  function edit(e?: Invitation) {
    S(e?.id || "");
    D(e ? editDraft(e) : blankEvent());
    I(undefined);
    go("form", !e);
  }
  const change = (patch: Partial<Draft>) => D({ ...draft, ...patch });
  const reminder = (n: number) =>
    n === 1440
      ? t("Day before", "Aik din pehle")
      : n === 60
        ? t("One hour before", "Aik ghanta pehle")
        : t("Off", "Band");
  const no = t("No response", "Jawab baqi");
  const kind = (e: Invitation) =>
    e.official
      ? t("Official invitation", "Rasmi dawat")
      : t("Personal invitation", "Zaati dawat");
  const labels: Record<Page, string> = {
    details: event?.title || "",
    form: event
      ? t("Edit event", "Taqreeb badlein")
      : t("Create event", "Taqreeb banayein"),
    program: t("Event functions", "Taqreeb ke marahil"),
    slot:
      index < 0
        ? t("Add function", "Function shamil karein")
        : t("Edit function", "Function badlein"),
    upload: t("Invitation image", "Dawat ka card"),
    audience: t("Invite guests", "Mehman bulayein"),
    individuals: t("Choose members", "Afraad chunein"),
    branches: t("Choose branches", "Shaakhein chunein"),
    review: t("Review invitation", "Dawat ka jaiza"),
    response: t("Will you attend?", "Kya aap shamil hon ge?"),
    remind: t("Event reminder", "Yaad dehani"),
    guests: t("Guest responses", "Mehmanon ke jawab"),
    cancel: t("Cancel event?", "Taqreeb mansookh karein?"),
    card: t("Invitation card", "Dawat nama"),
    alerts: t("Event alerts", "Taqreeb ki ittilaat"),
    settings: t("Alert settings", "Ittilaat ki tarteeb"),
  };
  async function submit(a: EventAction) {
    if (busy) return;
    B(true);
    clear();
    try {
      const result = await call(token, a);
      if (a.op === "image") {
        V(result.image || "");
        go("card");
        return;
      }
      set(result);
      if (a.op === "read") {
        if (key && !result.events.some((e) => e.id === key)) {
          S("");
          nav([]);
          E(missing);
        }
        return;
      }
      if (a.op === "preferences") {
        N(t("Settings saved.", "Tarteeb mehfooz ho gayi."));
        return;
      }
      if (a.op === "mark" || a.op === "dismiss") return;
      if (a.op === "create") {
        S(a.nonce);
        T(1);
      }
      go("details", true);
      N(
        a.op === "create"
          ? t("Invitation published.", "Dawat bhej di gayi.")
          : a.op === "edit"
            ? t("Invitation updated.", "Dawat badal gayi.")
            : a.op === "cancel"
              ? t("Event cancelled.", "Taqreeb mansookh ho gayi.")
              : a.op === "respond"
                ? t(
                    "Your response has been saved.",
                    "Aap ka jawab mehfooz ho gaya.",
                  )
                : t("Reminder saved.", "Yaad dehani mehfooz ho gayi."),
      );
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === "expired") expired();
      else
        E(
          msg === "conflict"
            ? t(
                "Invitation changed. Refresh before continuing.",
                "Dawat badal gayi. Pehle refresh karein.",
              )
            : t(
                "Check the date, image and active guests. Refresh if access has changed.",
                "Tareekh, tasveer aur mehman check karein. Zaroorat ho to refresh karein.",
              ),
        );
    } finally {
      B(false);
    }
  }
  async function connect(enable: boolean) {
    B(true);
    clear();
    try {
      const d = await device(
        enable,
        async () => (await call(token, { op: "webKey" })).webKey!,
      );
      if (d)
        await call(token, {
          op: enable ? "register" : "unregister",
          device: d,
        });
      N(
        enable
          ? t("Device alerts enabled.", "Device ki ittilaat chalu hain.")
          : t("Device alerts turned off.", "Device ki ittilaat band hain."),
      );
    } catch (e) {
      if ((e as Error).message === "expired") expired();
      else
        E(
          t(
            "Push is unavailable on this device. Check notification permission or use in-app alerts.",
            "Is device par push dastiyab nahi. Ijazat check karein ya app mein ittilaat dekhein.",
          ),
        );
    } finally {
      B(false);
    }
  }
  async function pick() {
    B(true);
    clear();
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        quality: 0.8,
      });
      if (result.canceled) return;
      const base = result.assets[0]?.base64?.split(",").at(-1);
      if (!base || base.length > 2796204 || !/^\/9j\/|^iVBORw0KGgo/.test(base))
        throw Error();
      I(
        "data:image/" +
          (base.startsWith("/") ? "jpeg" : "png") +
          ";base64," +
          base,
      );
      back();
    } catch {
      E(t("Choose a JPEG or PNG up to 2 MB.", "2 MB tak JPEG ya PNG chunein."));
    } finally {
      B(false);
    }
  }
  const button = (
    label: string,
    fn: () => void,
    secondary = false,
    disabled = false,
  ) => (
    <Action
      label={label}
      onPress={fn}
      secondary={secondary}
      disabled={disabled || busy}
    />
  );
  const refresh = button(
    t("Refresh", "Taza karein"),
    () => {
      if (page && page !== "details" && page !== "alerts") home();
      submit({ op: "read" });
    },
    true,
  );
  const empty = (
    <Copy kind="small">{t("Nothing here yet.", "Abhi koi record nahi.")}</Copy>
  );
  const program = (f: FunctionSlot, i: number, editable = false) => (
    <Card key={i}>
      <View style={row}>
        <Copy kind="title">{f.name}</Copy>
        <Copy accent kind="bold">
          {slotTime(f)} PKT
        </Copy>
      </View>
      <Copy>{slotDate(f)}</Copy>
      <View style={{ ...row, justifyContent: "flex-start" }}>
        <Icon name="MapPin" size={18} color={colors.muted} />
        <Copy>{f.venue}</Copy>
      </View>
      {!!f.map &&
        button(
          t("Directions", "Raasta dekhein"),
          () =>
            Linking.openURL(f.map).catch(() =>
              E(t("Unable to open the map.", "Naqsha nahi khul saka.")),
            ),
          true,
        )}
      {editable && (
        <View style={row}>
          {button(
            t("Edit", "Badlein"),
            () => {
              L(f);
              J(i);
              go("slot");
            },
            true,
          )}
          {button(
            t("Remove", "Hatayein"),
            () =>
              change({ functions: draft.functions.filter((_, n) => n !== i) }),
            true,
          )}
        </View>
      )}
    </Card>
  );
  const add = () => {
    J(-1);
    L(blankSlot());
    go("slot");
  };
  const timing = t(
    "Use Pakistan time (PKT).",
    "Pakistan ka waqt (PKT) likhein.",
  );
  const count = data ? recipients(draft, data.people).length : 0;
  const render = (p: Page): ReactNode => {
    if (!data) return null;
    if (p === "form")
      return (
        <>
          <Field
            label={t("Event name", "Taqreeb ka naam")}
            value={draft.title}
            maxLength={110}
            onChangeText={(title) => change({ title })}
          />
          <Copy kind="bold">{t("Category", "Qisam")}</Copy>
          {categories.map((c) => (
            <Row
              key={c}
              title={local(c)}
              chosen={draft.category === c}
              onPress={() => change({ category: c })}
            />
          ))}
          <Field
            label={t("Description (optional)", "Tafseel (ikhtiyari)")}
            value={draft.description}
            maxLength={2000}
            multiline
            onChangeText={(description) => change({ description })}
          />
          {button(
            t("Continue", "Aage barhein"),
            () => go("program"),
            false,
            !draft.title.trim(),
          )}
        </>
      );
    if (p === "program")
      return (
        <>
          <Copy>{timing}</Copy>
          {draft.functions.map((f, i) => program(f, i, true))}
          {draft.functions.length < 20 &&
            button(
              draft.functions.length
                ? t("Add another function", "Mazeed function shamil karein")
                : t("Add function", "Function shamil karein"),
              add,
              !!draft.functions.length,
            )}
          <Row
            title={labels.upload}
            icon="BookOpen"
            detail={
              (image ?? event?.hasImage)
                ? t("Attached", "Shamil hai")
                : t("Optional", "Ikhtiyari")
            }
            onPress={() => go("upload")}
          />
          {button(
            labels.audience,
            () => go("audience"),
            false,
            !draft.functions.length,
          )}
        </>
      );
    if (p === "slot")
      return (
        <>
          <Field
            label={t("Function name", "Function ka naam")}
            value={slot.name}
            placeholder="Mehndi, Barat, Walima"
            maxLength={90}
            onChangeText={(name) => L({ ...slot, name })}
          />
          <Field
            label={t("Date", "Tareekh")}
            placeholder="YYYY-MM-DD"
            value={slot.day}
            maxLength={10}
            onChangeText={(day) => L({ ...slot, day })}
          />
          <Field
            label={t("Time (PKT)", "Waqt (PKT)")}
            value={slot.time}
            placeholder="HH:MM · 18:30"
            maxLength={5}
            onChangeText={(time) => L({ ...slot, time })}
          />
          <Copy kind="small">{timing}</Copy>
          <Field
            label={t("Venue", "Maqam")}
            value={slot.venue}
            maxLength={240}
            onChangeText={(venue) => L({ ...slot, venue })}
          />
          <Field
            label={t("Map link (optional)", "Naqshay ka link (ikhtiyari)")}
            keyboardType="url"
            value={slot.map}
            maxLength={1200}
            placeholder="Google Maps / Apple Maps"
            onChangeText={(map) => L({ ...slot, map })}
          />
          {button(t("Save function", "Function mehfooz karein"), () => {
            const f = {
              ...slot,
              name: slot.name.trim(),
              venue: slot.venue.trim(),
              map: slot.map.trim(),
            };
            if (!validMap(f.map))
              return E(
                t(
                  "Use an HTTPS link from Google Maps or Apple Maps.",
                  "Google Maps ya Apple Maps ka HTTPS link dein.",
                ),
              );
            if (!validSlot(f) || start(f) <= Date.now())
              return E(
                t(
                  "Enter the name, venue and a future date and time in YYYY-MM-DD and HH:MM format.",
                  "Naam, maqam, aanay wali tareekh YYYY-MM-DD aur waqt HH:MM likhein.",
                ),
              );
            const list =
              index < 0
                ? [...draft.functions, f]
                : draft.functions.map((v, n) => (n === index ? f : v));
            change({ functions: list.sort((x, y) => start(x) - start(y)) });
            back();
          })}
        </>
      );
    if (p === "upload")
      return (
        <>
          <Copy>
            {t(
              "Choose a JPEG or PNG up to 2 MB. Everyone invited can see the entire image.",
              "2 MB tak JPEG ya PNG chunein. Tamam mehman poori tasveer dekh sakte hain.",
            )}
          </Copy>
          {!!image && (
            <Image
              source={{ uri: image }}
              resizeMode="contain"
              style={{ width: "100%", height: 320 }}
            />
          )}
          {button(t("Choose image", "Tasveer chunein"), pick)}
          {!!(image ?? event?.hasImage) &&
            button(
              t("Remove image", "Tasveer hatayein"),
              () => {
                I("");
                back();
              },
              true,
            )}
        </>
      );
    if (p === "audience")
      return (
        <>
          <Copy>
            {t(
              "Only members with active accounts can be invited.",
              "Sirf chalu account walay afraad ko dawat milegi.",
            )}
          </Copy>
          <Row
            title={t("Entire biradari", "Tamam biradari")}
            chosen={draft.everyone}
            onPress={() =>
              change({ everyone: true, individuals: [], branches: [] })
            }
          />
          <Row
            title={t("Selected guests", "Muntakhib mehman")}
            chosen={!draft.everyone}
            onPress={() => change({ everyone: false })}
          />
          {!draft.everyone &&
            (["branches", "individuals"] as const).map((k) => (
              <Row
                key={k}
                title={labels[k]}
                detail={String(draft[k].length)}
                onPress={() => go(k)}
              />
            ))}
          <Copy kind="bold">
            {count} {t("active guests", "mehmaan")}
          </Copy>
          {button(labels.review, () => go("review"), false, !count)}
        </>
      );
    if (p === "branches" || p === "individuals") {
      const people = data.people.filter(
        (x) =>
          (p === "branches" ? x.branch : x.eligible) &&
          x.name.toLowerCase().includes(query.trim().toLowerCase()),
      );
      return (
        <>
          <Field
            label={t("Search by name", "Naam se talaash")}
            value={query}
            onChangeText={Q}
          />
          {button(t("Done", "Mukammal") + " (" + draft[p].length + ")", back)}
          {people.map((x) => (
            <Row
              key={x.id}
              title={x.name}
              detail={
                p === "branches"
                  ? x.members.length + t(" active", " afraad")
                  : undefined
              }
              chosen={draft[p].includes(x.id)}
              onPress={() => change({ [p]: toggle(draft[p], x.id) })}
            />
          ))}
          {!people.length && empty}
        </>
      );
    }
    if (p === "review")
      return (
        <>
          <Copy kind="title">{draft.title}</Copy>
          <Copy>{local(draft.category)}</Copy>
          {!!draft.description && <Copy>{draft.description}</Copy>}
          {draft.functions.map((f, i) => program(f, i))}
          {!!image && (
            <Image
              source={{ uri: image }}
              style={{ width: "100%", height: 260 }}
              resizeMode="contain"
            />
          )}
          <Copy kind="bold">
            {count} {t("active guests", "mehmaan")} ·{" "}
            {draft.everyone
              ? t("Entire biradari", "Tamam biradari")
              : t("Selected guests", "Muntakhib mehman")}
          </Copy>
          {draft.category === "Janazah" && (
            <Copy accent>
              {t(
                "Priority alerts respect each guest’s notification settings.",
                "Fori ittilaat mehmanon ki tarteeb ke mutabiq bheji jayengi.",
              )}
            </Copy>
          )}
          <Copy kind="small">
            {t(
              "Invitations stay in TiwanaConnect. Check names and details before publishing.",
              "Dawat sirf TiwanaConnect mein rahegi. Bhejne se pehle tafseel check karein.",
            )}
          </Copy>
          {button(
            event
              ? t("Save and notify", "Mehfooz karein aur batayein")
              : t("Publish invitation", "Dawat bhejein"),
            () =>
              submit(
                event
                  ? { op: "edit", ...scope, draft, image }
                  : { op: "create", nonce: data.nonce, draft, image },
              ),
          )}
        </>
      );
    if (p === "alerts")
      return (
        <>
          <Row
            title={labels.settings}
            icon="Settings"
            onPress={() => go("settings")}
          />
          {!!data.alerts.length &&
            button(
              t("Mark all as read", "Sab parhay huay karein"),
              () => submit({ op: "mark" }),
              true,
            )}
          {!data.alerts.length && empty}
          {data.alerts.map((n) => {
            const [label, description] = n.kind.split(" · ");
            const detail = [
              n.urgent ? "Janazah" : null,
              local(label),
              description,
              new Date(n.due).toLocaleDateString("en-GB", {
                timeZone: "Asia/Karachi",
              }),
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <Card key={n.id}>
                <Row
                  title={n.title}
                  detail={detail}
                  icon="Bell"
                  onPress={() => {
                    const e = data.events.find((x) => x.id === n.eventId);
                    if (e) choose(e);
                  }}
                />
                <View style={row}>
                  <Copy kind="small" accent={!n.read}>
                    {n.read ? t("Read", "Parhi hui") : t("Unread", "An parhi")}
                  </Copy>
                  {button(
                    t("Delete", "Hatayein"),
                    () => submit({ op: "dismiss", id: n.id }),
                    true,
                  )}
                </View>
              </Card>
            );
          })}
          {refresh}
        </>
      );
    if (p === "settings")
      return (
        <>
          <Copy>
            {t(
              "Choose which updates you receive. Invitations remain in your calendar even when alerts are off.",
              "Ittilaat band hon tab bhi dawat aap ki fehrist mein rahegi.",
            )}
          </Copy>
          {(["regular", "urgent"] as const).map((k) => (
            <Row
              key={k}
              title={
                k === "urgent"
                  ? t("Priority Janazah alerts", "Janazah ki fori ittilaat")
                  : t(
                      "Event updates and reminders",
                      "Taqreeb ki ittilaat aur yaad dehani",
                    )
              }
              chosen={data.preferences[k]}
              detail={data.preferences[k] ? t("On", "Chalu") : t("Off", "Band")}
              onPress={() => {
                if (!busy)
                  submit({
                    op: "preferences",
                    preferences: {
                      ...data.preferences,
                      [k]: !data.preferences[k],
                    },
                  });
              }}
            />
          ))}
          <Copy kind="small">
            {t(
              "Turning off a category clears its scheduled reminders.",
              "Ittilaat band karne se is qisam ki tay shuda yaad dehaniyan hat jayengi.",
            )}
          </Copy>
          <Copy kind="title">{t("This device", "Yeh device")}</Copy>
          <Copy kind="small">
            {t(
              "Push notifications show a private prompt. Open TiwanaConnect to see details.",
              "Push par mukhtasar paigham milega. Tafseel ke liye TiwanaConnect kholein.",
            )}
          </Copy>
          {button(
            t("Enable device alerts", "Device ki ittilaat chalu karein"),
            () => connect(true),
          )}
          {button(
            t("Turn off device alerts", "Device ki ittilaat band karein"),
            () => connect(false),
            true,
          )}
        </>
      );
    if (!event) return empty;
    const e = event,
      active = status(e) === "Upcoming";
    if (p === "details")
      return (
        <>
          <View style={row}>
            <Copy accent kind="bold">
              {kind(e)}
            </Copy>
            <Copy kind="small">{local(status(e))}</Copy>
          </View>
          {e.category === "Janazah" && (
            <Copy accent kind="bold">
              {t("Priority · Janazah", "Fori · Janazah")}
            </Copy>
          )}
          <Entry
            label={t("Organizer", "Muntazim")}
            value={e.official ? local("Administration") : e.organizer}
          />
          {!!e.description && <Copy>{e.description}</Copy>}
          {e.hasImage && (
            <Row
              title={labels.card}
              icon="BookOpen"
              onPress={() => submit({ op: "image", ...scope })}
            />
          )}
          {e.functions.map((f, i) => program(f, i))}
          {e.mine ? (
            <>
              <Row
                title={labels.guests}
                icon="UsersRound"
                detail={String(e.guests?.length || 0)}
                onPress={() => go("guests")}
              />
              {active &&
                button(t("Edit event", "Taqreeb badlein"), () => edit(e))}
              {active &&
                button(
                  t("Cancel event", "Taqreeb mansookh karein"),
                  () => go("cancel"),
                  true,
                )}
            </>
          ) : (
            <>
              {!!e.response && (
                <Entry
                  label={t("Your response", "Aap ka jawab")}
                  value={local(e.response)}
                />
              )}
              {active &&
                button(
                  e.response
                    ? t("Change response", "Jawab badlein")
                    : t("Respond", "Jawab dein"),
                  () => go("response"),
                )}
              {active && (
                <Row
                  title={labels.remind}
                  detail={reminder(e.reminder || 0)}
                  icon="Bell"
                  onPress={() => go("remind")}
                />
              )}
            </>
          )}
          {!error && refresh}
        </>
      );
    if (p === "card")
      return (
        <>
          <ScrollView maximumZoomScale={4} minimumZoomScale={1}>
            <Image
              source={{ uri: view }}
              accessibilityLabel={e.title}
              style={{ height: 500, width: "100%" }}
              resizeMode="contain"
            />
          </ScrollView>
          {active &&
            !e.mine &&
            button(t("Respond", "Jawab dein"), () => go("response"))}
        </>
      );
    if (p === "cancel")
      return (
        <>
          <Copy kind="title">{e.title}</Copy>
          <Copy>
            {t(
              "All guests will see the cancellation. Responses and reminders will stop.",
              "Tamam mehmanon ko mansookhi nazar aayegi. Jawab aur yaad dehani band ho jayenge.",
            )}
          </Copy>
          {button(t("Cancel and notify", "Mansookh kar ke batayein"), () =>
            submit({ op: "cancel", ...scope }),
          )}
          {button(t("Keep event", "Taqreeb barqarar rakhein"), back, true)}
        </>
      );
    if (p === "guests")
      return (
        <>
          <Copy kind="bold">{e.title}</Copy>
          {[...responses, null].map((response) => {
            const members =
              e.guests?.filter((g) => g.response === response) || [];
            return (
              <Card key={response || "none"}>
                <View style={row}>
                  <Copy kind="bold">{response ? local(response) : no}</Copy>
                  <Copy accent kind="title">
                    {members.length}
                  </Copy>
                </View>
                {members.map((g) => (
                  <Copy key={g.id}>{g.name}</Copy>
                ))}
              </Card>
            );
          })}
        </>
      );
    if (p === "response")
      return (
        <>
          <Copy>
            {t(
              "Reply for yourself for the entire event. Only the organizer and authorized administrators can see your answer.",
              "Poori taqreeb ke liye sirf apna jawab dein. Sirf muntazim aur majaz intizamiya dekh sakte hain.",
            )}
          </Copy>
          {responses.map((response) => (
            <Action
              key={response}
              selected={e.response === response}
              disabled={busy}
              label={local(response)}
              secondary
              onPress={() => submit({ op: "respond", ...scope, response })}
            />
          ))}
        </>
      );
    if (p === "remind") {
      const enabled =
        e.category === "Janazah"
          ? data.preferences.urgent
          : data.preferences.regular;
      return (
        <>
          <Copy>
            {enabled
              ? t(
                  "Applies to each function where this reminder time is still ahead.",
                  "Har function se pehle yaad dehani hogi agar iska waqt baqi hai.",
                )
              : t("Turn on alerts first.", "Pehle ittilaat chalu karein.")}
          </Copy>
          {!enabled && (
            <Row title={labels.settings} onPress={() => go("settings")} />
          )}
          {reminders.map((minutes) => (
            <Action
              key={minutes}
              selected={e.reminder === minutes}
              disabled={
                busy ||
                (!!minutes && (!enabled || !reminderTimes(e, minutes).length))
              }
              secondary
              label={reminder(minutes)}
              onPress={() => submit({ op: "remind", ...scope, minutes })}
            />
          ))}
        </>
      );
    }
  };
  const tabs = [
    local("Upcoming"),
    t("My events", "Meri taqreebat"),
    local("Past"),
    local("Cancelled"),
  ];
  const items =
    data?.events
      .filter((e) =>
        tab === 1
          ? e.mine
          : !e.mine && status(e) === ["Upcoming", "", "Past", "Cancelled"][tab],
      )
      .sort(
        (x, y) =>
          (tab === 2 ? -1 : 1) * (start(nextSlot(x)) - start(nextSlot(y))),
      ) || [];
  const issues = error ? (
    <>
      <Copy accent>{error}</Copy>
      {refresh}
    </>
  ) : null;
  return (
    <>
      {!data && !error && <ActivityIndicator color={colors.coral} />}
      {!page && issues}
      {!!data && (
        <View
          aria-hidden={!!page}
          pointerEvents={page ? "none" : "auto"}
          style={{ gap: tokens.space.md }}
        >
          {button(t("Create event", "Taqreeb banayein"), () => edit())}
          <Row
            title={labels.alerts}
            icon="Bell"
            detail={
              String(data.alerts.filter((n) => !n.read).length) +
              t(" unread", " an parhi")
            }
            onPress={() => go("alerts")}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: tokens.space.sm }}
          >
            {tabs.map((label, i) => (
              <Action
                key={i}
                label={label}
                secondary
                selected={tab === i}
                onPress={() => T(i)}
              />
            ))}
          </ScrollView>
          {items.map((e) => {
            const f = nextSlot(e);
            return (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={e.title}
                onPress={() => choose(e)}
              >
                <Card style={{ padding: tokens.space.md }}>
                  <View style={row}>
                    <Copy accent kind="bold">
                      {e.category === "Janazah"
                        ? t("Priority · Janazah", "Fori · Janazah")
                        : kind(e)}
                    </Copy>
                    <Copy kind="small">
                      {e.mine
                        ? local(status(e))
                        : e.response
                          ? local(e.response)
                          : local(e.category)}
                    </Copy>
                  </View>
                  <View style={row}>
                    <View
                      style={{
                        alignItems: "center",
                        gap: tokens.space.xs,
                        backgroundColor: colors.tint,
                        borderRadius: tokens.radius.md,
                        padding: tokens.space.sm,
                        minWidth: 58,
                      }}
                    >
                      <Copy accent kind="bold">
                        {new Date(f.day + "T12:00:00Z").toLocaleDateString(
                          "en-GB",
                          { month: "short", timeZone: "UTC" },
                        )}
                      </Copy>
                      <Copy kind="title">{f.day.slice(-2)}</Copy>
                    </View>
                    <View style={{ flex: 1, gap: tokens.space.xs }}>
                      <Copy kind="title">{e.title}</Copy>
                      <Copy kind="small">
                        {f.name} · {slotTime(f)} PKT
                      </Copy>
                    </View>
                    <Icon name="ChevronRight" color={colors.coral} />
                  </View>
                  <Copy kind="small">
                    {f.venue}
                    {e.functions.length > 1
                      ? " · " + e.functions.length + t(" functions", " marahil")
                      : ""}
                  </Copy>
                </Card>
              </Pressable>
            );
          })}
          {!items.length && (
            <Card>
              <Icon name="CalendarDays" color={colors.coral} size={28} />
              <Copy kind="title">
                {tab === 0
                  ? t("No invitations yet", "Abhi koi dawat nahi")
                  : t("No events here", "Koi taqreeb nahi")}
              </Copy>
              <Copy>
                {tab === 1
                  ? t(
                      "Events you organize appear here.",
                      "Aap ki banayi hui taqreebat yahan nazar aayengi.",
                    )
                  : t(
                      "You can refresh to check for updates.",
                      "Nayi ittilaat ke liye refresh karein.",
                    )}
              </Copy>
            </Card>
          )}
          {!error && refresh}
        </View>
      )}
      <Modal visible={!!page} onRequestClose={back} animationType="none">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
            }}
          >
            <View style={{ ...row, padding: tokens.space.md }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Go back", "Wapas")}
                disabled={busy}
                onPress={back}
                style={{ padding: tokens.space.sm }}
              >
                <Icon name="ChevronLeft" color={colors.heading} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={home}
              >
                <Copy accent>{t("Family events", "Khandani taqreebat")}</Copy>
              </Pressable>
            </View>
            <ScrollView
              key={page}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: tokens.space.md,
                padding: tokens.space.lg,
              }}
            >
              {!!page && <Copy kind="heading">{labels[page]}</Copy>}
              {!!notice && <Copy accent>{notice}</Copy>}
              {!!page && render(page)}
              {busy && <ActivityIndicator color={colors.coral} />}
              {issues}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
