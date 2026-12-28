import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import {
  View,
  Pressable,
  Modal,
  ScrollView,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  blankCampaign,
  purposes,
  pendingCount,
  dueCount,
  pakistanDay,
  type Draft,
  type Campaign,
  type Command,
  type Fundraising,
  type Refund,
  type Contribution,
} from "../../../fundraising";
import { pkr, positiveRupees, wholeRupees } from "../../../welfare";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { request } from "@/lib/member";
import { Copy, Field, Entry, Row } from "./MemberUI";
import { Action, Card } from "./ui";
import Icon from "./Icon";
type Page =
  | "detail"
  | "editor"
  | "audience"
  | "branches"
  | "individuals"
  | "recipient"
  | "review"
  | "give"
  | "contributors"
  | "payments"
  | "confirm"
  | "comments"
  | "end"
  | "preview"
  | "refunds"
  | "record";
const roman: Record<string, string> = {
  Welfare: "Falah",
  Events: "Taqreebat",
  Gatherings: "Ijtima",
  Emergencies: "Hangaami zarooriyat",
  Other: "Deegar",
  Organizer: "Muntazim",
  Administration: "Intizamiya",
  Open: "Jaari",
  Rejected: "Na manzoor",
  Pending: "Faislay ka intizaar",
  Accepted: "Manzoor",
  Declined: "Na manzoor",
  Closed: "Mukammal",
  Cancelled: "Mansookh",
  Anonymous: "Naam makhfi",
};
const date = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
const row = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "space-between" as const,
  gap: tokens.space.sm,
};

async function load(token: string, change: Command) {
  const r = await request({ op: "fundraising", change }, token);
  if (!r.fundraising) throw Error("offline");
  return r.fundraising;
}
export default function Campaigns({
  initial,
  token,
  expired,
}: {
  initial?: string;
  token: string;
  expired: () => void;
}) {
  const { language } = useLanguage(),
    { colors } = useTheme(),
    ur = language === "romanUrdu",
    t = (a: string, b: string) => (ur ? b : a),
    local = (s: string) => (ur ? roman[s] || s : s);
  const [data, set] = useState<Fundraising>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [stack, nav] = useState<Page[]>([]),
    [tab, T] = useState(0),
    [selected, S] = useState(""),
    [draft, D] = useState<Draft>(blankCampaign),
    [query, Q] = useState(""),
    [value, V] = useState(""),
    [note, A] = useState(""),
    [cancel, X] = useState(false),
    [key, K] = useState("");
  const page = stack.at(-1),
    c = data?.campaigns.find((x) => x.id === selected),
    scope = { id: selected, version: c?.version ?? -1 };
  const screenFail = useEffectEvent((e: Error) => {
    if (e.message === "expired") expired();
    else
      E(
        t(
          "Fundraising is unavailable. Check your connection or contact administration.",
          "Muhim dastiyab nahi. Internet check karein ya intizamiya se rabta karein.",
        ),
      );
  });
  useEffect(() => {
    let live = true;
    load(token, { op: "read" })
      .then((d) => {
        if (live) {
          set(d);
          if (initial) {
            if (d.campaigns.some((c) => c.id === initial)) {
              S(initial);
              nav(["detail"]);
            } else T(2);
          }
        }
      })
      .catch((e) => {
        if (live) screenFail(e);
      });
    return () => {
      live = false;
    };
  }, [token, initial]);
  const clear = () => {
    E("");
    N("");
    Q("");
  };
  function go(p: Page, reset = false) {
    clear();
    nav((v) => (reset ? [p] : [...v, p]));
  }
  function back() {
    if (busy) return;
    clear();
    nav((v) => v.slice(0, -1));
  }
  function home() {
    clear();
    nav([]);
    S("");
  }
  function pick(c: Campaign) {
    S(c.id);
    go("detail", true);
  }
  function change(d: Partial<Draft>) {
    D((old) => ({ ...old, ...d }));
    E("");
  }
  function edit(current?: Campaign) {
    S(current?.id || "");
    if (current) {
      const {
        title,
        purpose,
        description,
        recipient,
        instructions,
        deadline,
        target,
        everyone,
        branches,
        individuals,
      } = current;
      D({
        title,
        purpose,
        description,
        recipient,
        instructions,
        deadline,
        target,
        everyone,
        branches,
        individuals,
      });
    } else D(blankCampaign());
    go("editor", !current);
  }
  const title = t("Fundraising", "Chanda muhim");
  const headings: Record<Page, string> = {
    detail: c?.title || title,
    editor: c
      ? t("Edit campaign", "Muhim badlein")
      : t("New campaign", "Nayi muhim"),
    recipient: t("Contribution recipient", "Raqam kis ko milegi"),
    audience: t("Campaign audience", "Muhim kis ko dikhani hai"),
    individuals: t("Choose members", "Afraad chunein"),
    branches: t("Choose branches", "Shaakhein chunein"),
    review: t("Review campaign", "Muhim ka jaiza"),
    give: t("Record contribution", "Raqam darj karein"),
    contributors: t("Contributors", "Hissa denay walay"),
    comments: t("Comments", "Tabsaray"),
    payments: t("Review payments", "Adaigiyon ka jaiza"),
    confirm: t("Confirm contribution?", "Raqam ki tasdeeq?"),
    end: cancel
      ? t("Cancel campaign?", "Muhim mansookh karein?")
      : t("Close campaign?", "Muhim band karein?"),
    preview: t("Proportional refunds", "Hissay ke mutabiq wapsi"),
    refunds: t("Refunds", "Raqam ki wapsi"),
    record: t("Record refund", "Wapsi darj karein"),
  };
  const submit = async (a: Command) => {
    if (busy) return;
    E("");
    N("");
    B(true);
    try {
      const next = await load(token, a);
      set(next);
      switch (a.op) {
        case "read":
          if (selected && !next.campaigns.some((x) => x.id === selected))
            home();
          break;
        case "create":
          S(a.nonce);
          T(1);
          go("detail", true);
          N(
            t(
              "Awaiting approval. Only you and reviewers can see this campaign.",
              "Manzoori ka intizaar hai. Sirf aap aur intizamiya dekh sakte hain.",
            ),
          );
          break;
        case "edit":
          go("detail", true);
          N(t("Campaign updated.", "Muhim tabdeel ho gayi."));
          break;
        case "contribute":
          go("detail", true);
          N(
            t(
              "Pending acceptance. Your contribution counts once the organizer accepts it.",
              "Muntazim ki tasdeeq ke baad raqam jama hogi.",
            ),
          );
          break;
        case "comment":
          A("");
          break;
        case "decide":
          nav(["detail", "payments"]);
          N(
            a.accept
              ? t("Contribution recorded.", "Raqam darj ho gayi.")
              : t("Contribution declined.", "Raqam na manzoor hui."),
          );
          break;
        case "preview":
          go("preview");
          break;
        case "close":
          go("detail", true);
          N(
            a.cancel
              ? t("Campaign cancelled.", "Muhim mansookh ho gayi.")
              : t("Campaign closed.", "Muhim band ho gayi."),
          );
          break;
        case "refund":
          nav(["detail", "refunds"]);
          N(t("External refund recorded.", "Wapsi darj ho gayi."));
          break;
      }
    } catch (e) {
      if (e instanceof Error && e.message === "expired") expired();
      else
        E(
          e instanceof Error && e.message === "conflict"
            ? t(
                "Campaign changed. Refresh and check the latest details before trying again.",
                "Muhim badal gayi. Refresh kar ke dobara jaiza lein.",
              )
            : t(
                "Unable to save. Check the details and refresh if access changed.",
                "Tafseel check karein aur dobara koshish karein.",
              ),
        );
    } finally {
      B(false);
    }
  };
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
      disabled={busy || disabled}
    />
  );
  const refresh = button(
    t("Refresh", "Taza karein"),
    () => {
      if (page && page !== "detail") home();
      submit({ op: "read" });
    },
    true,
  );
  const issues = error ? (
    <>
      <Copy accent>{error}</Copy>
      {refresh}
    </>
  ) : null;
  const badMoney = t(
    "Enter whole rupees, at least PKR 1.",
    "Sirf pooray rupay likhein. Kam az kam 1 rupya.",
  );
  const audience = (d: Draft) =>
    d.everyone
      ? t("Entire biradari", "Tamam biradari")
      : [
          d.individuals.length
            ? d.individuals.length +
              (d.individuals.length === 1
                ? t(" member", " fard")
                : t(" members", " afraad"))
            : "",
          d.branches.length
            ? d.branches.length +
              (d.branches.length === 1
                ? t(" branch", " shaakh")
                : t(" branches", " shaakhein"))
            : "",
        ]
          .filter(Boolean)
          .join(" · ");
  const settings = (d: Draft) => (
    <>
      <Entry
        label={t("Recipient", "Raqam wusool karne wala")}
        value={local(d.recipient)}
      />
      <Entry
        label={t("Payment instructions", "Adaigi ki tafseel")}
        value={d.instructions}
      />
      {(!c || c.mine || page === "review") && (
        <Entry label={headings.audience} value={audience(d)} />
      )}
      <Entry label={t("Deadline", "Aakhri tareekh")} value={d.deadline} />
    </>
  );
  const progress = (a: Campaign) => (
    <>
      <View style={row}>
        <Copy kind="title">{pkr(a.raised)}</Copy>
        <Copy kind="small">
          {a.target
            ? t("Goal ", "Hadaf ") + pkr(a.target)
            : t("No fixed target", "Hadaf tay nahi")}
        </Copy>
      </View>
      {!!a.target && (
        <View
          style={{
            height: 6,
            backgroundColor: colors.rule,
            borderRadius: tokens.radius.pill,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.min(100, (100 * Number(a.raised)) / Number(a.target))}%`,
              backgroundColor: colors.coral,
              borderRadius: tokens.radius.pill,
            }}
          />
        </View>
      )}
    </>
  );
  const card = (a: Campaign) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.title}
      key={a.id}
      onPress={() => pick(a)}
    >
      <Card style={{ padding: tokens.space.md }}>
        <View style={row}>
          <Copy accent kind="bold">
            {local(a.purpose)}
          </Copy>
          <Copy kind="small">{local(a.status)}</Copy>
        </View>
        <View style={row}>
          <Copy kind="title">{a.title}</Copy>
          <Icon name="ChevronRight" color={colors.coral} />
        </View>
        {progress(a)}
        <Copy kind="small">
          {a.mine
            ? pendingCount(a)
              ? pendingCount(a) + t(" to review", " ka jaiza lein")
              : dueCount(a)
                ? dueCount(a) + t(" refunds due", " ki wapsi baqi")
                : t("Your campaign", "Aap ki muhim")
            : a.organizer}
          {a.deadline ? " · " + a.deadline : ""}
        </Copy>
      </Card>
    </Pressable>
  );
  const share = (r: Refund, canRecord = false) => (
    <Card key={r.id}>
      <View style={row}>
        <Copy kind="bold">{r.donor}</Copy>
        <Copy kind="title">{pkr(r.amount)}</Copy>
      </View>
      <Copy kind="small">
        {t("Contributed ", "Jama ") + pkr(r.contributed)}
      </Copy>
      {r.paid ? (
        <Copy>
          {t("Refund recorded ", "Wapsi darj hui ") + date(r.paid)}
          {r.reference ? " · " + r.reference : ""}
        </Copy>
      ) : (
        page !== "preview" && (
          <Copy accent>{t("Refund due", "Wapsi baqi")}</Copy>
        )
      )}
      {canRecord &&
        !r.paid &&
        button(
          headings.record,
          () => {
            K(r.id);
            A("");
            go("record");
          },
          true,
        )}
    </Card>
  );
  const gift = (g: Contribution, review = false) => (
    <Card key={g.id}>
      <View style={row}>
        <Copy kind="bold">
          {g.mine
            ? t("You", "Aap")
            : g.anonymous && g.donor === "Anonymous"
              ? local("Anonymous")
              : g.donor}
        </Copy>
        <Copy kind="title">{pkr(g.amount)}</Copy>
      </View>
      <Copy kind="small">
        {local(g.status)} · {date(g.created)}
        {g.anonymous && g.donor !== "Anonymous"
          ? " · " + local("Anonymous")
          : ""}
        {g.manual ? t(" · Added by admin", " · Intizamiya ki entry") : ""}
      </Copy>
      {review &&
        g.status === "Pending" &&
        button(t("Review", "Jaiza lein"), () => {
          K(g.id);
          go("confirm");
        })}
    </Card>
  );
  const none = (
    <Copy kind="small">{t("No entries yet.", "Abhi koi record nahi.")}</Copy>
  );
  const amountField = (label: string) => (
    <Field
      label={label}
      value={value}
      keyboardType="number-pad"
      inputMode="numeric"
      onChangeText={V}
      placeholder="0"
    />
  );
  function render(p: Page): ReactNode {
    if (!data) return null;
    const next = t("Continue", "Aage barhein");
    if (p === "editor")
      return (
        <>
          <Field
            label={t("Campaign title", "Muhim ka naam")}
            value={draft.title}
            maxLength={120}
            onChangeText={(title) => change({ title })}
          />
          <Copy kind="bold">{t("Purpose", "Maqsad")}</Copy>
          <View
            style={{ ...row, flexWrap: "wrap", justifyContent: "flex-start" }}
          >
            {purposes.map((purpose) => (
              <Action
                key={purpose}
                label={local(purpose)}
                secondary
                selected={draft.purpose === purpose}
                onPress={() => change({ purpose })}
              />
            ))}
          </View>
          <Field
            label={t("Description", "Tafseel")}
            multiline
            maxLength={2400}
            value={draft.description}
            onChangeText={(description) => change({ description })}
          />
          <Field
            label={t("Target in PKR (optional)", "Hadaf PKR mein (ikhtiyari)")}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="0"
            value={draft.target}

            onChangeText={(target) => change({ target })}
          />
          <Field
            label={t("Deadline (optional)", "Aakhri tareekh (ikhtiyari)")}
            value={draft.deadline}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            onChangeText={(deadline) => change({ deadline })}
          />
          <Copy kind="small">
            {t(
              "Contributions stay open until you close the campaign, even after the target or deadline.",
              "Hadaf ya tareekh ke baad bhi raqam tab tak jama hogi jab tak aap muhim band na karein.",
            )}
          </Copy>
          {button(next, () => {
            if (!draft.title.trim() || !draft.description.trim())
              return E(
                t(
                  "Enter a title and description.",
                  "Naam aur tafseel likhein.",
                ),
              );
            if (draft.target && !positiveRupees.test(draft.target.trim()))
              return E(badMoney);
            const day = draft.deadline;
            if (
              day &&
              (!/^\d{4}-\d\d-\d\d$/.test(day) ||
                !Number.isFinite(Date.parse(day)) ||
                new Date(day).toISOString().slice(0, 10) !== day ||
                (day !== c?.deadline && day < pakistanDay(new Date())))
            )
              return E(
                t(
                  "Enter a valid date from today onward in YYYY-MM-DD format.",
                  "Aaj ya baad ki tareekh YYYY-MM-DD mein likhein.",
                ),
              );
            go("recipient");
          })}
        </>
      );
    if (p === "recipient")
      return (
        <>
          {(["Organizer", "Administration"] as const).map((recipient) => (
            <Row
              key={recipient}
              title={local(recipient)}
              onPress={() => change({ recipient })}
              chosen={draft.recipient === recipient}
            />
          ))}
          <Field
            label={t(
              "Payment instructions (optional)",
              "Adaigi ki tafseel (ikhtiyari)",
            )}
            multiline
            value={draft.instructions}
            maxLength={480}
            onChangeText={(instructions) => change({ instructions })}
          />
          <Copy kind="small">
            {t(
              "Everyone in the campaign audience can read these instructions.",
              "Muhim dekhnay walay tamam afraad yeh tafseel parh sakte hain.",
            )}
          </Copy>
          {button(next, () => go("audience"))}
        </>
      );
    if (p === "audience")
      return (
        <>
          <Row
            title={t("Entire biradari", "Tamam biradari")}
            chosen={draft.everyone}
            onPress={() =>
              change({ everyone: true, branches: [], individuals: [] })
            }
          />
          <Row
            title={t(
              "Selected people and branches",
              "Muntakhib afraad aur shaakhein",
            )}
            chosen={!draft.everyone}
            onPress={() => change({ everyone: false })}
          />
          {!draft.everyone && (
            <>
              {(["branches", "individuals"] as const).map((k) => (
                <Row
                  key={k}
                  title={headings[k]}
                  detail={
                    String(draft[k].length) + t(" selected", " muntakhib")
                  }
                  onPress={() => go(k)}
                />
              ))}
              <Copy kind="small">
                {t(
                  "Each branch includes the selected ancestor and their descendants.",
                  "Har shaakh mein muntakhib buzurg aur unki aulaad shamil hai.",
                )}
              </Copy>
            </>
          )}
          {button(
            headings.review,
            () => go("review"),
            false,
            !draft.everyone &&
              !draft.branches.length &&
              !draft.individuals.length,
          )}
        </>
      );
    if (p === "individuals" || p === "branches") {
      const options = data.people.filter(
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
          {!options.length && none}
          {options.map((x) => (
            <Row
              title={x.name}
              key={x.id}
              chosen={draft[p].includes(x.id)}
              onPress={() =>
                change({
                  [p]: draft[p].includes(x.id)
                    ? draft[p].filter((v) => v !== x.id)
                    : [...draft[p], x.id],
                })
              }
            />
          ))}
        </>
      );
    }
    if (p === "review")
      return (
        <>
          <Card>
            <Copy accent>{local(draft.purpose)}</Copy>
            <Copy kind="title">{draft.title}</Copy>
            <Copy>{draft.description}</Copy>
            {draft.target && (
              <Entry label={t("Target", "Hadaf")} value={pkr(draft.target)} />
            )}
            {settings(draft)}
            {!draft.everyone &&
              [...draft.branches, ...draft.individuals].map((id, i) => (
                <Copy key={i}>
                  {data.people.find((x) => x.id === id)?.name ||
                    t("Unavailable", "Dastiyab nahi")}
                  {i < draft.branches.length ? t(" · Branch", " · Shaakh") : ""}
                </Copy>
              ))}
          </Card>
          <Copy kind="small">
            {c?.status === "Open"
              ? t(
                  "Changes will be published immediately.",
                  "Tabdeeli foran nazar aayegi.",
                )
              : t(
                  "Administration reviews your campaign before publication.",
                  "Intizamiya ki manzoori ke baad muhim nazar aayegi.",
                )}
          </Copy>
          {button(
            c?.status === "Open"
              ? t("Save changes", "Tabdeeli mehfooz karein")
              : t("Send for approval", "Manzoori ke liye bhejein"),
            () =>
              submit(
                c
                  ? { op: "edit", ...scope, draft }
                  : { op: "create", nonce: data.nonce, draft },
              ),
          )}
        </>
      );
    if (!c) return none;
    const open = c.status === "Open",
      finished = !!c.closed;
    const accepted = c.gifts.filter((g) => g.status === "Accepted");
    if (p === "detail")
      return (
        <>
          <Card>
            <View style={row}>
              <Copy accent kind="bold">
                {local(c.purpose)}
              </Copy>
              <Copy kind="small">{local(c.status)}</Copy>
            </View>
            {progress(c)}
            <Copy>{c.description}</Copy>
            <Entry label={t("Organizer", "Muntazim")} value={c.organizer} />
            {settings(c)}
          </Card>
          {open &&
            button(t("Contribute", "Hissa dein"), () => {
              V("");
              go("give");
            })}
          {open && c.mine && (
            <Row
              title={headings.payments}
              icon="Wallet"
              detail={pendingCount(c) + t(" pending", " baqi")}
              onPress={() => go("payments")}
            />
          )}
          {(open || finished) && (
            <>
              <Row
                title={headings.contributors}
                icon="UsersRound"
                detail={String(accepted.length)}
                onPress={() => go("contributors")}
              />
              <Row
                title={headings.comments}
                icon="BookOpen"
                detail={String(c.comments.length)}
                onPress={() => {
                  A("");
                  go("comments");
                }}
              />
            </>
          )}
          {finished && (c.mine || c.refunds.length > 0) && (
            <Row
              title={headings.refunds}
              icon="Wallet"
              detail={String(dueCount(c)) + t(" outstanding", " baqi")}
              onPress={() => go("refunds")}
            />
          )}
          {c.mine && !finished && (
            <>
              {button(headings.editor, () => edit(c), true)}
              {open &&
                button(
                  t("Close campaign", "Muhim band karein"),
                  () => {
                    X(false);
                    V("0");
                    go("end");
                  },
                  true,
                )}
              {button(
                t("Cancel campaign", "Muhim mansookh karein"),
                () => {
                  X(true);
                  V(c.raised);
                  go("end");
                },
                true,
              )}
            </>
          )}
          {!error && refresh}
        </>
      );
    if (p === "give")
      return (
        <>
          <Card>
            <Copy kind="bold">{c.title}</Copy>
            <Entry
              label={t("Recipient", "Raqam wusool karne wala")}
              value={local(c.recipient)}
            />
            <Copy>
              {c.instructions ||
                t(
                  "Contact the recipient for payment details.",
                  "Adaigi ki tafseel ke liye rabta karein.",
                )}
            </Copy>
          </Card>
          <Copy>
            {t(
              "Pay outside the app, then submit your amount. The organizer confirms receipt.",
              "App se bahar adaigi kar ke raqam darj karein. Muntazim tasdeeq karenge.",
            )}
          </Copy>
          {amountField(t("Amount (PKR)", "Raqam (PKR)"))}
          <Copy kind="small">
            {t(
              "Anonymous hides your name from other contributors. The organizer and authorized administrators can identify you.",
              "Naam makhfi ho to bhi muntazim aur majaz intizamiya aap ki shanakht dekh sakte hain.",
            )}
          </Copy>
          {[true, false].map((anonymous) => (
            <Action
              key={String(anonymous)}
              secondary={!anonymous}
              disabled={busy}
              label={
                anonymous
                  ? t("Submit anonymously", "Naam makhfi rakhein")
                  : t("Submit with name", "Naam ke saath bhejein")
              }
              onPress={() =>
                positiveRupees.test(value.trim())
                  ? submit({
                      op: "contribute",
                      ...scope,
                      amount: value.trim(),
                      anonymous,
                    })
                  : E(badMoney)
              }
            />
          ))}
        </>
      );
    if (p === "contributors")
      return accepted.length ? accepted.map((g) => gift(g)) : none;
    if (p === "comments")
      return (
        <>
          {open && (
            <>
              <Field
                label={t("Your comment", "Aap ka tabsara")}
                multiline
                maxLength={1200}
                value={note}
                onChangeText={A}
              />
              {button(
                t("Post comment", "Tabsara bhejein"),
                () => submit({ op: "comment", ...scope, body: note.trim() }),
                false,
                !note.trim(),
              )}
            </>
          )}
          {!c.comments.length && none}
          {[...c.comments].reverse().map((m) => (
            <Card key={m.id}>
              <View style={row}>
                <Copy kind="bold">{m.author}</Copy>
                <Copy kind="small">{date(m.created)}</Copy>
              </View>
              <Copy>{m.body}</Copy>
            </Card>
          ))}
        </>
      );
    if (p === "payments")
      return c.gifts.length
        ? [...c.gifts]
            .sort(
              (a, b) =>
                Number(b.status === "Pending") - Number(a.status === "Pending"),
            )
            .map((g) => gift(g, true))
        : none;
    if (p === "confirm") {
      const g = c.gifts.find((g) => g.id === key);
      return (
        g && (
          <>
            {gift(g)}
            <Copy>
              {t(
                "Accept only after confirming payment with the recipient.",
                "Raqam milne ki tasdeeq ke baad hi manzoor karein.",
              )}
            </Copy>
            {[true, false].map((accept) => (
              <Action
                key={String(accept)}
                secondary={!accept}
                label={
                  accept
                    ? t("Accept", "Manzoor karein")
                    : t("Decline", "Na manzoor karein")
                }
                disabled={busy}
                onPress={() =>
                  submit({ op: "decide", ...scope, gift: key, accept })
                }
              />
            ))}
          </>
        )
      );
    }
    if (p === "end")
      return pendingCount(c) ? (
        <>
          <Copy>
            {t(
              "Accept or decline every pending contribution before ending this campaign.",
              "Muhim khatam karne se pehle har raqam ka faisla karein.",
            )}
          </Copy>
          {button(headings.payments, () => nav(["detail", "payments"]))}
        </>
      ) : (
        <>
          <Entry
            label={t("Accepted contributions", "Tasdeeq shuda raqam")}
            value={pkr(c.raised)}
          />
          {amountField(t("Unused amount (PKR)", "Bachi hui raqam (PKR)"))}
          <Copy>
            {t(
              "Return unused money in proportion to accepted contributions. Enter zero if none remains.",
              "Bachi hui raqam hissay ke mutabiq wapis karein. Agar kuch baqi nahi to zero likhein.",
            )}
          </Copy>
          {button(t("Review refunds", "Wapsi ka jaiza"), () => {
            if (
              !wholeRupees.test(value.trim()) ||
              BigInt(value.trim()) > BigInt(c.raised)
            )
              return E(
                t(
                  "Enter whole rupees from zero up to the accepted total.",
                  "Zero se jama raqam tak pooray rupay likhein.",
                ),
              );
            submit({ op: "preview", ...scope, cancel, unused: value.trim() });
          })}
        </>
      );
    if (p === "preview")
      return (
        <>
          <Entry
            label={t("Unused amount", "Bachi hui raqam")}
            value={pkr(value.trim())}
          />
          {data.preview?.length ? (
            data.preview.map((v) => share(v))
          ) : (
            <Copy>
              {t("No refunds required.", "Raqam wapis karna zaroori nahi.")}
            </Copy>
          )}
          <Copy>
            {t(
              "This action is final. Payments will stop. Record refunds after returning the money outside the app.",
              "Yeh faisla hatmi hai. Adaigiyan ruk jayengi. App se bahar raqam wapis kar ke darj karein.",
            )}
          </Copy>
          {button(
            cancel
              ? t("Confirm cancellation", "Mansookhi ki tasdeeq")
              : t("Confirm closure", "Band karne ki tasdeeq"),
            () =>
              submit({ op: "close", ...scope, cancel, unused: value.trim() }),
          )}
        </>
      );
    if (p === "refunds")
      return c.refunds.length ? c.refunds.map((r) => share(r, c.mine)) : none;
    const refund = c.refunds.find((x) => x.id === key);
    if (p === "record" && refund)
      return (
        <>
          {share(refund)}
          <Copy>
            {t(
              "Record only after returning this money to the contributor.",
              "Raqam wapis karne ke baad darj karein.",
            )}
          </Copy>
          <Field
            label={t(
              "Payment reference or cash details",
              "Adaigi ka hawala ya naqad ki tafseel",
            )}
            value={note}
            maxLength={160}
            onChangeText={A}
          />
          {button(
            t("Confirm refund paid", "Wapsi ki tasdeeq"),
            () =>
              submit({
                op: "refund",
                ...scope,
                refund: key,
                reference: note.trim(),
              }),
            false,
            !note.trim(),
          )}
        </>
      );
  }
  const sections = [
    t("Browse", "Dekhein"),
    t("My campaigns", "Meri muhim"),
    t("My contributions", "Meri imdaad"),
  ];
  const list =
    data?.campaigns.filter((v) =>
      tab === 1 ? v.mine : ["Open", "Closed", "Cancelled"].includes(v.status),
    ) || [];
  return (
    <>
      {!data && !error && <ActivityIndicator color={colors.coral} />}
      {!page && issues}
      {data && (
        <View
          style={{ gap: tokens.space.md }}
          aria-hidden={!!page}
          pointerEvents={page ? "none" : "auto"}
        >
          {button(t("Start a campaign", "Muhim shuru karein"), () => edit())}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: tokens.space.md }}
          >
            {sections.map((text, i) => (
              <Pressable
                key={text}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === i }}
                onPress={() => {
                  clear();
                  T(i);
                }}
                style={{
                  paddingVertical: tokens.space.sm,
                  borderBottomWidth: 2,
                  borderColor: tab === i ? colors.coral : colors.rule,
                }}
              >
                <Copy accent={tab === i} kind="bold">
                  {text}
                </Copy>
              </Pressable>
            ))}
          </ScrollView>
          {tab === 2 ? (
            data.history.length ? (
              data.history.map((h) => (
                <View key={h.id} style={{ gap: tokens.space.sm }}>
                  <Copy kind="title">
                    {h.title || t("Private campaign", "Makhfi muhim")}
                  </Copy>
                  {h.gifts.map((g) => gift(g))}
                  {h.refunds.map((v) => share(v))}
                </View>
              ))
            ) : (
              none
            )
          ) : list.length ? (
            list.map(card)
          ) : (
            <Card>
              <Icon name="Megaphone" size={30} color={colors.coral} />
              <Copy kind="title">
                {t("No campaigns yet", "Abhi koi muhim nahi")}
              </Copy>
              <Copy kind="small">
                {t(
                  "Start a campaign for a family cause. Administration reviews it before publication.",
                  "Khandan ki madad ke liye muhim shuru karein. Intizamiya manzoori degi.",
                )}
              </Copy>
            </Card>
          )}
          {refresh}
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
                onPress={back}
                style={{ padding: tokens.space.sm }}
              >
                <Icon name="ChevronLeft" color={colors.heading} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={home}
                disabled={busy}
              >
                <Copy accent>{title}</Copy>
              </Pressable>
            </View>
            <ScrollView
              key={page === "detail" ? page + c?.version : page}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: tokens.space.md,
                padding: tokens.space.lg,
              }}
            >
              {page && <Copy kind="heading">{headings[page]}</Copy>}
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
