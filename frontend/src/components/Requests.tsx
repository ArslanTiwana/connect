import { useState, useRef, useEffect, useEffectEvent } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  KeyboardAvoidingView,
  Platform,
  View,
  ScrollView,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLanguage } from "@/i18n";
import { tokens, useTheme } from "@/theme";
import { request } from "@/lib/member";
import { Action, Card } from "./ui";
import { Copy, Entry, Field, Row } from "./MemberUI";
import Icon from "./Icon";
import { displayName } from "../../../member-profile";
import type { Person } from "../../../family-graph";
import {
  editable,
  empty,
  isRegistry,
  lifeEvents,
  ticketKey,
  validDraft,
  type Command,
  type Draft,
  type Inbox,
  type Kind,
  type Ticket,
} from "../../../requests";

type Page =
  | "categories"
  | "form"
  | "picker"
  | "identity"
  | "sent"
  | "pending"
  | "detail"
  | "withdraw";
type Props = {
  people: Person[];
  token: string;
  expired: () => void;
  start: "" | "Deactivate" | "Complaint";
};
async function load(token: string, change: Command) {
  const result = (await request({ op: "requests", change }, token)).requests;
  if (!result) throw Error("offline");
  return result;
}
export default function Requests({ people, token, expired, start }: Props) {
  const { colors } = useTheme(),
    ur = useLanguage().language === "romanUrdu";
  const t = (en: string, roman: string) => (ur ? roman : en);
  const sequence = useRef(0);
  const [data, set] = useState<Inbox>(),
    [stack, nav] = useState<Page[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState("");
  const [draft, D] = useState<Draft>(() => empty("Add")),
    [query, Q] = useState(""),
    [selected, S] = useState("");
  const page = stack.at(-1),
    items = data?.items || [],
    entry = items.find((x) => x.id === selected);
  const names: Record<Kind, string> = {
    Add: t("Add a relative", "Rishtedaar shamil karein"),
    Correct: t("Correct a record", "Record durust karein"),
    Event: t("Report a life event", "Zindagi ka waqia darj karein"),
    Complaint: t("Private complaint", "Makhfi shikayat"),
    Deactivate: t("Deactivate my account", "Mera account band karein"),
  };
  const topics: Record<Kind, string> = {
    Add: t("Relationship", "Rishta"),
    Correct: t("Field", "Maloomat ka hissa"),
    Event: t("Event", "Waqia"),
    Complaint: "",
    Deactivate: "",
  };
  const details: Record<Kind, string> = {
    Add: t("Name", "Naam"),
    Correct: t("Correction", "Durust maloomat"),
    Event: t("Details", "Tafseel"),
    Complaint: t("Message", "Paigham"),
    Deactivate: t("Note (optional)", "Paigham (marzi se)"),
  };
  const events: Record<string, string> = {
    Birth: t("Birth", "Paidaish"),
    Marriage: t("Marriage", "Shaadi"),
    Death: t("Death", "Wafaat"),
  };
  const admin = t("Administration", "Intizamiya"),
    president = t("President", "Sadar"),
    pending = t("Pending requests", "Zair-e-ghaur darkhwastein"),
    edit = t("Edit request", "Darkhwast badlein");
  const title: Record<Page, string> = {
    categories: t("Request category", "Darkhwast ki qism"),
    form: entry
      ? edit
      : draft.kind === "Deactivate"
        ? t("Request deactivation?", "Account band karna hai?")
        : names[draft.kind],
    picker: t("Choose a member", "Fard chunein"),
    identity: t("Complaint identity", "Shikayat ki pehchan"),
    sent: t("Complaint submitted", "Shikayat bhej di gayi"),
    pending,
    detail: entry ? names[entry.kind] : pending,
    withdraw: t("Withdraw request?", "Darkhwast wapas lein?"),
  };
  const clear = () => {
    N("");
    E("");
    Q("");
  };
  function go(p: Page) {
    clear();
    nav((x) => [...x, p]);
  }
  function home() {
    clear();
    nav([]);
    S("");
    D(empty("Add"));
  }
  function back() {
    if (busy) return;
    if (stack.length <= 1 || page === "sent") home();
    else {
      clear();
      nav((x) => x.slice(0, -1));
    }
  }
  function startForm(kind: Kind, office = "") {
    S("");
    D({
      ...empty(kind),
      ...(office ? { recipient: "President", term: office } : {}),
    });
    go("form");
  }
  function ready(r: Inbox) {
    set(r);
    if (start === "Complaint") {
      if (r.term) startForm("Complaint", r.term);
      else
        N(
          t(
            "There is no serving president available.",
            "Filhaal koi sadar dastiyab nahi.",
          ),
        );
    }
    if (start === "Deactivate") {
      const found = r.items.find((x) => x.kind === "Deactivate");
      if (found) {
        S(found.id);
        go("detail");
      } else startForm(start);
    }
  }
  function fail(e: Error) {
    if (e.message === "expired") {
      expired();
      return;
    }
    E(
      e.message === "conflict" || e.message === "unavailable"
        ? t(
            "This request or recipient has changed. Refresh your pending requests.",
            "Darkhwast ya wasool karne wala badal gaya hai. Fehrist taza karein.",
          )
        : t(
            "Could not complete the request. Check your connection and try again.",
            "Darkhwast mukammal nahi hui. Internet check kar ke dobara koshish karein.",
          ),
    );
  }
  const init = useEffectEvent(ready),
    failed = useEffectEvent(fail);
  useEffect(() => {
    let live = true;
    load(token, { op: "read" })
      .then((x) => {
        if (live) init(x);
      })
      .catch((e) => {
        if (live) failed(e);
      });
    return () => {
      live = false;
    };
  }, [token]);
  const acceptRefresh = useEffectEvent((fresh: Inbox) => {
    if (
      entry &&
      !fresh.items.some((x) => x.id === entry.id && x.version === entry.version)
    ) {
      home();
      nav(["pending"]);
      N(
        t(
          "The request changed or was removed.",
          "Darkhwast badal gayi ya mita di gayi hai.",
        ),
      );
    } else if (
      draft.recipient === "President" &&
      draft.term &&
      draft.term !== fresh.term
    ) {
      D({ ...draft, term: "" });
      if (page === "identity") back();
    }
    set(fresh);
  });
  const sync = useEffectEvent(async () => {
    if (busy || !data || AppState.currentState === "background") return;
    const n = sequence.current;
    try {
      const fresh = await load(token, { op: "read" });
      if (n === sequence.current) acceptRefresh(fresh);
    } catch (e) {
      if (
        n === sequence.current &&
        e instanceof Error &&
        ["expired", "unavailable"].includes(e.message)
      ) {
        home();
        set(undefined);
        failed(e);
      }
    }
  });
  useEffect(() => {
    const timer = setInterval(() => void sync(), 30000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  async function run(change: Command) {
    if (busy) return;
    ++sequence.current;
    B(true);
    clear();
    try {
      const r = await load(token, change);
      if (!data) {
        ready(r);
        return;
      }
      set(r);
      S("");
      D(empty("Add"));
      if (change.op === "read") {
        if (page) nav(["pending"]);
        return;
      }
      if (change.op === "create" && draft.kind === "Complaint") {
        nav(["sent"]);
        return;
      }
      nav(["pending"]);
      N(
        change.op === "withdraw"
          ? t(
              "Request withdrawn and deleted.",
              "Darkhwast wapas le kar mita di gayi.",
            )
          : change.op === "edit"
            ? t("Changes saved.", "Tabdeeli mehfooz ho gayi.")
            : t("Request submitted.", "Darkhwast bhej di gayi."),
      );
    } catch (e) {
      fail(e as Error);
    } finally {
      B(false);
    }
  }
  const refresh = (
    <Action
      secondary
      label={t("Refresh", "Taza karein")}
      disabled={busy}
      onPress={() => run({ op: "read" })}
    />
  );
  const feedback = (
    <>
      {!!notice && <Copy accent>{notice}</Copy>}
      {busy && <ActivityIndicator color={colors.coral} />}
      {!!error && (
        <>
          <Copy accent>{error}</Copy>
          {refresh}
        </>
      )}
    </>
  );
  if (!data)
    return error ? feedback : <ActivityIndicator color={colors.coral} />;
  const term = data.term;
  function patch(change: Partial<Draft>) {
    D({ ...draft, ...change });
  }
  function save(anonymous = false) {
    const value = { ...draft, anonymous };
    void run(
      entry
        ? { op: "edit", ...ticketKey(entry), draft: value }
        : { op: "create", draft: value },
    );
  }
  const recipient = (x: Draft) =>
    x.recipient === "Administration" ? admin : t("President", "Sadar");
  const privateNote = t(
    "Only pending submissions are kept. A decision or withdrawal permanently deletes the submission.",
    "Sirf zair-e-ghaur darkhwastein rehti hain. Faislay ya wapsi par darkhwast hamesha ke liye mit jati hai.",
  );
  const noPresident = t(
    "There is no serving president available.",
    "Filhaal koi sadar dastiyab nahi.",
  );
  const relative = (id: string) => {
    const p = people.find((x) => x.id === id);
    return p ? displayName(p, ur) : "";
  };
  const choose = (x: Ticket) => {
    S(x.id);
    go("detail");
  };
  const newLabel = t("New request", "Nayi darkhwast");
  function withdraw() {
    if (entry) void run({ op: "withdraw", ...ticketKey(entry) });
  }
  function render(p: Page) {
    if (p === "categories")
      return (
        <>
          {(["Add", "Correct", "Event", "Deactivate"] as const).map((x) => (
            <Row
              key={x}
              title={names[x]}
              icon={
                x === "Add"
                  ? "UsersRound"
                  : x === "Correct"
                    ? "Pencil"
                    : x === "Event"
                      ? "CalendarDays"
                      : "KeyRound"
              }
              onPress={() => {
                const known =
                  x === "Deactivate" && items.find((k) => k.kind === x);
                if (known) choose(known);
                else startForm(x);
              }}
            />
          ))}
        </>
      );
    if (p === "picker") {
      const found = people.filter((x) =>
        displayName(x, ur).toLowerCase().includes(query.trim().toLowerCase()),
      );
      return (
        <>
          <Field
            label={t("Search by name", "Naam se talash karein")}
            value={query}
            onChangeText={Q}
          />
          {found.map((x) => (
            <Row
              key={x.id}
              face={x}
              title={displayName(x, ur)}
              detail={x.born || undefined}
              chosen={draft.target === x.id}
              onPress={() => {
                patch({ target: x.id });
                back();
              }}
            />
          ))}
          {!found.length && (
            <Copy>{t("No matching members.", "Koi fard nahi mila.")}</Copy>
          )}
        </>
      );
    }
    if (p === "form") {
      const k = draft.kind,
        complaint = k === "Complaint";
      return (
        <>
          {entry && <Copy kind="bold">{names[k]}</Copy>}
          {isRegistry(k) && (
            <>
              <Row
                icon="UserRound"
                title={
                  k === "Add"
                    ? t("Related member", "Rishtedaar")
                    : t("Member", "Fard")
                }
                detail={relative(draft.target) || title.picker}
                onPress={() => go("picker")}
              />
              {k === "Event" ? (
                <>
                  <Copy kind="bold">{topics.Event}</Copy>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: tokens.space.sm,
                    }}
                  >
                    {lifeEvents.map((x) => (
                      <Action
                        key={x}
                        label={events[x]}
                        secondary
                        selected={draft.topic === x}
                        onPress={() => patch({ topic: x })}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <Field
                  label={topics[k]}
                  placeholder={
                    k === "Add"
                      ? t("e.g. Daughter", "Misal, beti")
                      : t("e.g. Birth year", "Misal, paidaish ka saal")
                  }
                  value={draft.topic}
                  maxLength={120}
                  onChangeText={(topic) => patch({ topic })}
                />
              )}
            </>
          )}
          {k === "Deactivate" && (
            <Card style={{ backgroundColor: colors.tint }}>
              <Copy kind="bold">
                {t(
                  "Your family record will stay in the tree.",
                  "Aap ka record shajray mein rahega.",
                )}
              </Copy>
              <Copy>
                {t(
                  "If approved, you will be signed out on all devices. Contact administration to reactivate your account.",
                  "Manzoori ke baad tamam devices se sign out ho jayenge. Bahali ke liye intizamiya se rabta karein.",
                )}
              </Copy>
            </Card>
          )}
          {complaint && (
            <>
              <Copy kind="bold">{t("Recipient", "Paigham kisko bhejein")}</Copy>
              <Action
                label={admin}
                secondary
                selected={draft.recipient === "Administration"}
                onPress={() => patch({ recipient: "Administration", term: "" })}
              />
              <Action
                label={president}
                disabled={!term}
                secondary
                selected={!!term && draft.term === term}
                onPress={() => patch({ recipient: "President", term })}
              />
              {!term && <Copy kind="small">{noPresident}</Copy>}
              {draft.recipient === "President" && !draft.term && (
                <Copy accent>
                  {t(
                    "The original recipient is unavailable. Choose a recipient to send again.",
                    "Pehla wasool karne wala dastiyab nahi. Dobara bhejne ke liye kisi ko chunein.",
                  )}
                </Copy>
              )}
            </>
          )}
          <Field
            label={details[k]}
            multiline={k !== "Add"}
            value={draft.details}
            maxLength={k === "Add" ? 120 : 2500}
            onChangeText={(details) => patch({ details })}
          />
          <Copy kind="small">{privateNote}</Copy>
          <Action
            label={
              complaint
                ? t("Choose identity", "Pehchan chunein")
                : entry
                  ? t("Save changes", "Tabdeeli mehfooz karein")
                  : t("Submit", "Bhejein")
            }
            disabled={
              busy ||
              !validDraft(draft, term) ||
              (isRegistry(k) && !relative(draft.target))
            }
            onPress={() => (complaint ? go("identity") : save())}
          />
        </>
      );
    }
    if (p === "identity")
      return (
        <>
          <Entry
            label={t("Recipient", "Wasool karne wala")}
            value={recipient(draft)}
          />
          <Card>
            <Icon name="LockKeyhole" color={colors.coral} size={24} />
            <Copy kind="bold">
              {t("Who can see your name?", "Aap ka naam kaun dekh sakta hai?")}
            </Copy>
            <Copy>
              {t(
                "An anonymous complaint hides your identity from the reviewer. The super admin can look up the sender while it is pending. Leave identifying details out of your message.",
                "Gumnaam shikayat mein aap ka naam chhupa rahega. Faislay se pehle super admin aap ki pehchan dekh sakta hai. Paigham mein apni pehchan na likhein.",
              )}
            </Copy>
            <Copy kind="small">
              {t(
                "Family privacy rules still apply when you send with your name.",
                "Naam ke saath bhejne par bhi khandani privacy lagu rahegi.",
              )}
            </Copy>
          </Card>
          {entry && (
            <Copy accent>
              {t(
                "Changing the recipient or name setting cannot undo what someone has already read.",
                "Pehle parhay huay paigham ko tabdeeli se wapas nahi liya ja sakta.",
              )}
            </Copy>
          )}
          <Action
            label={t("Send anonymously", "Gumnaam bhejein")}
            disabled={busy}
            onPress={() => save(true)}
          />
          <Action
            label={t("Send with name", "Naam ke saath bhejein")}
            secondary
            disabled={busy}
            onPress={() => save(false)}
          />
        </>
      );
    if (p === "sent")
      return (
        <>
          <Card>
            <Icon name="Check" color={colors.coral} size={30} />
            <Copy>
              {t(
                "Your complaint is in the recipient’s private inbox. You can edit or withdraw it while it is pending.",
                "Aap ki shikayat makhfi inbox mein bhej di gayi hai. Faislay se pehle aap isay badal ya wapas le sakte hain.",
              )}
            </Copy>
          </Card>
          <Action label={pending} onPress={() => nav(["pending"])} />
        </>
      );
    if (p === "pending")
      return (
        <>
          {!items.length && (
            <Card>
              <Copy kind="title">
                {t("No pending requests", "Koi darkhwast zair-e-ghaur nahi")}
              </Copy>
              <Copy>{privateNote}</Copy>
            </Card>
          )}
          {items.map((x) => (
            <Row
              key={x.id}
              icon={x.kind === "Complaint" ? "LockKeyhole" : "Mail"}
              title={names[x.kind]}
              detail={[
                x.target ? relative(x.target) : recipient(x),
                new Date(x.created).toLocaleDateString("en-GB", {
                  timeZone: "Asia/Karachi",
                }),
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() => choose(x)}
            />
          ))}
          {!error && refresh}
        </>
      );
    if (!entry)
      return (
        <Copy>{t("Request unavailable.", "Darkhwast dastiyab nahi.")}</Copy>
      );
    if (p === "withdraw")
      return (
        <>
          <Copy kind="bold">{names[entry.kind]}</Copy>
          <Copy>
            {t(
              "This permanently deletes your submission. You cannot undo this action.",
              "Yeh darkhwast hamesha ke liye mit jayegi. Isay bahaal nahi kar sakte.",
            )}
          </Copy>
          <Action
            label={t("Withdraw", "Wapas lein")}
            disabled={busy}
            onPress={withdraw}
          />
          <Action
            label={t("Cancel", "Mansookh")}
            secondary
            disabled={busy}
            onPress={back}
          />
        </>
      );
    return (
      <>
        <Card>
          <Copy accent kind="bold">
            {t("Pending", "Zair-e-ghaur")}
          </Copy>
          <Entry
            label={t("Recipient", "Wasool karne wala")}
            value={recipient(entry)}
          />
          {entry.recipient === "President" && !entry.term && (
            <Copy>
              {t(
                "The original president is unavailable. Edit to choose a new recipient or withdraw.",
                "Pehle sadar dastiyab nahi. Naya wasool karne wala chunein ya wapas lein.",
              )}
            </Copy>
          )}
          {entry.kind === "Complaint" && (
            <Entry
              label={t("Identity", "Pehchan")}
              value={
                entry.anonymous
                  ? t("Anonymous", "Gumnaam")
                  : t("With name", "Naam ke saath")
              }
            />
          )}
          {!!entry.target && (
            <Entry
              label={t("Member", "Fard")}
              value={
                relative(entry.target) || t("Unavailable", "Dastiyab nahi")
              }
            />
          )}
          {!!entry.topic && (
            <Entry
              label={topics[entry.kind]}
              value={entry.kind === "Event" ? events[entry.topic] : entry.topic}
            />
          )}
          {!!entry.details && (
            <Entry label={details[entry.kind]} value={entry.details} />
          )}
        </Card>
        <Action
          label={edit}
          disabled={busy}
          onPress={() => {
            D(editable(entry));
            go("form");
          }}
        />
        <Action
          label={t("Withdraw request", "Darkhwast wapas lein")}
          secondary
          disabled={busy}
          onPress={() => go("withdraw")}
        />
        <Copy kind="small">{privateNote}</Copy>
      </>
    );
  }
  return (
    <>
      {!page && feedback}
      <Card style={{ backgroundColor: colors.tint }}>
        <View
          style={{
            flexDirection: "row",
            gap: tokens.space.sm,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Copy kind="title">
            {t("Family records and access", "Khandani record aur account")}
          </Copy>
          <Icon name="Pencil" color={colors.coral} size={24} />
        </View>
        <Copy>
          {t(
            "Add a relative, correct a record, report a life event or request account deactivation.",
            "Rishtedaar shamil karein, record durust karein, kisi waqia ki ittila dein ya account band karne ki darkhwast karein.",
          )}
        </Copy>
        <Action
          label={newLabel}
          onPress={() => {
            S("");
            go("categories");
          }}
        />
      </Card>
      <Row
        title={pending}
        detail={items.length + t(" awaiting review", " zair-e-ghaur")}
        icon="Mail"
        onPress={() => {
          S("");
          go("pending");
        }}
      />
      <Row
        title={names.Complaint}
        icon="LockKeyhole"
        detail={
          term ? t("Administration or president", "Intizamiya ya sadar") : admin
        }
        onPress={() => startForm("Complaint")}
      />
      <Copy kind="small">{privateNote}</Copy>
      {!error && refresh}
      <Modal visible={!!page} animationType="none" onRequestClose={back}>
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
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                padding: tokens.space.md,
              }}
            >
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
                accessibilityLabel={t("Requests home", "Darkhwaston ka safha")}
                onPress={home}
                disabled={busy}
              >
                <Copy accent>{t("My requests", "Meri darkhwastein")}</Copy>
              </Pressable>
            </View>
            <ScrollView
              key={page}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                padding: tokens.space.lg,
                gap: tokens.space.md,
              }}
            >
              {!!page && <Copy kind="heading">{title[page]}</Copy>}
              {feedback}
              {!!page && render(page)}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
