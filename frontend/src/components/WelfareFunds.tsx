import { useEffect, useEffectEvent, useState } from "react";
import {
  View,
  Modal,
  Pressable,
  ScrollView,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Picker from "expo-document-picker";
import {
  channels,
  pkr,
  positiveRupees,
  type Welfare,
  type Method,
  type WelfareAction,
  type FundSummary,
  type Aid,
} from "../../../welfare";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { request } from "@/lib/member";
import { Copy, Entry, Field, Row } from "./MemberUI";
import { Action, Card } from "./ui";
import Icon from "./Icon";
type Page =
  | "fund"
  | "contributors"
  | "methods"
  | "instructions"
  | "give"
  | "sent"
  | "donations"
  | "request"
  | "confirm"
  | "requests"
  | "payments"
  | "choose";
async function load(token: string, change: WelfareAction, version?: number) {
  const result = await request({ op: "welfare", change, version }, token);
  if (!result.welfare) throw new Error("offline");
  return result.welfare;
}
const roman: Record<string, string> = {
  Pending: "Jaanch jaari hai",
  Verified: "Tasdeeq ho gayi",
  Rejected: "Na manzoor",
  Declined: "Na manzoor",
  Approved: "Manzoor",
  "Awaiting president": "Sadar ki manzoori ka intizaar",
  "Partially paid": "Juzvi adaigi",
  Paid: "Adaigi mukammal",
};
export default function WelfareFunds({
  initial,
  token,
  expired,
}: {
  initial?: "donations" | "requests";
  token: string;
  expired: () => void;
}) {
  const { language } = useLanguage(),
    { colors } = useTheme(),
    ur = language === "romanUrdu",
    t = (en: string, roman: string) => (ur ? roman : en);
  const [w, set] = useState<Welfare>(),
    [stack, nav] = useState<Page[]>(initial ? [initial] : []),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [selected, select] = useState(""),
    [method, choose] = useState<Method>("Bank transfer"),
    [amount, A] = useState(""),
    [reference, R] = useState(""),
    [anon, H] = useState(true),
    [reason, why] = useState(""),
    [doc, D] = useState<{ name: string; data: string }>(),
    [caseId, C] = useState(""),
    [notice, N] = useState("");
  const page = stack.at(-1);
  const find = (id: string) => w?.funds.find((f) => f.id === id);
  const fund = find(selected);
  const date = (s: string) =>
    new Date(s).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Karachi",
    });
  const label = (s: string) => (ur ? roman[s] || s : s);
  const name = (f?: FundSummary) =>
    f?.name === "General welfare" ? t(f.name, "Aam falah") : f?.name || "";
  const channel = (m: Method) => (m === "Cash" ? t("Cash", "Naqad") : m);
  const fail = useEffectEvent((e: Error) => {
    if (e.message === "expired") expired();
    else
      E(
        t(
          "Welfare is unavailable. Please refresh or contact administration.",
          "Funds filhaal dastiyab nahi. Dobara koshish karein ya intizamiya se rabta karein.",
        ),
      );
  });
  useEffect(() => {
    let live = true;
    load(token, { op: "read" })
      .then((v) => {
        if (live) set(v);
      })
      .catch((e) => {
        if (live) fail(e);
      });
    return () => {
      live = false;
    };
  }, [token]);
  function reset() {
    D(undefined);
    A("");
    R("");
    why("");
    H(true);
    E("");
    N("");
  }
  function go(next: Page, root = false) {
    E("");
    N("");
    nav((v) => (root ? [next] : [...v, next]));
  }
  function back() {
    if (busy) return;
    E("");
    N("");
    if (stack.length < 2) reset();
    nav((v) => v.slice(0, -1));
  }
  function all() {
    reset();
    nav([]);
  }
  async function run(change: WelfareAction) {
    if (busy) return;
    B(true);
    E("");
    try {
      const v = await load(token, change, w?.version);
      set(v);
      if (change.op === "donate") {
        reset();
        go("sent", true);
      }
      if (change.op === "request") {
        reset();
        go("requests", true);
        N(
          t(
            "Your private request was submitted.",
            "Aap ki makhfi darkhwast bhej di gayi.",
          ),
        );
      }
    } catch (e) {
      if (e instanceof Error && e.message === "expired") expired();
      else
        E(
          e instanceof Error && e.message === "conflict"
            ? t(
                "Records changed. Refresh, then check your history before trying again.",
                "Record badal gaya. Refresh kar ke pehle apni tareekh dekhein.",
              )
            : t(
                "Unable to complete this action. Check your details and try again.",
                "Tafseel check kar ke dobara koshish karein.",
              ),
        );
    } finally {
      B(false);
    }
  }
  async function attach() {
    E("");
    try {
      const result = await Picker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "application/pdf"],
        base64: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      let data = "";
      if (Platform.OS === "web") {
        data = asset.base64?.split(",").at(-1) || "";
      } else {
        const { File, Paths } = await import("expo-file-system");
        const local = new File(asset.uri);
        try {
          if (local.size > 2097152) throw Error();
          data = await local.base64();
        } finally {
          if (local.uri.startsWith(Paths.cache.uri)) local.delete();
        }
      }
      if (
        !data ||
        data.length > 2796204 ||
        (asset.size || 0) > 2097152 ||
        asset.name.length > 160 ||
        !/[.](pdf|jpe?g|png)$/i.test(asset.name)
      )
        throw Error();
      D({ name: asset.name, data });
    } catch {
      E(
        t(
          "Choose a PDF, JPEG or PNG up to 2 MB.",
          "2 MB tak PDF, JPEG ya PNG chunein.",
        ),
      );
    }
  }
  const valid = () => {
    if (positiveRupees.test(amount.trim())) return true;
    E(
      t(
        "Enter whole rupees, at least PKR 1.",
        "Sirf pooray rupay likhein. Kam az kam 1 rupya.",
      ),
    );
    return false;
  };
  const next = (l: string, action: () => void, secondary = false) => (
    <Action label={l} onPress={action} disabled={busy} secondary={secondary} />
  );
  const refresh = next(
    t("Refresh", "Taza karein"),
    () => run({ op: "read" }),
    true,
  );
  const issues = error ? (
    <>
      <Copy accent>{error}</Copy>
      {refresh}
    </>
  ) : null;
  const row = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: tokens.space.sm,
  };
  const titles: Record<Page, string> = {
    fund: name(fund),
    contributors: t("Contributors", "Hissa denay walay"),
    methods: t("Payment method", "Adaigi ka tareeqa"),
    instructions: channel(method),
    give: t("Record contribution", "Raqam darj karein"),
    sent: t("Awaiting verification", "Tasdeeq ka intizaar"),
    donations: t("My contributions", "Meri imdaad"),
    choose: t("Choose a fund", "Fund chunein"),
    request: t("Request assistance", "Madad ki darkhwast"),
    confirm: t("Submit private request?", "Makhfi darkhwast bhejein?"),
    requests: t("My assistance requests", "Meri darkhwastein"),
    payments: t("Assistance payments", "Imdaad ki adaigiyan"),
  };
  const payment = (a: Aid) => (
    <>
      <Entry label={t("Status", "Soorat-e-haal")} value={label(a.status)} />
      <Entry label={t("Requested", "Darkhwast")} value={pkr(a.amount)} />
      <Entry label={t("Paid", "Ada shuda")} value={pkr(a.paid)} />
      <Entry label={t("Remaining", "Baqi")} value={pkr(a.remaining)} />
      <Copy>{a.reason}</Copy>
      {a.filename && <Copy kind="small">{a.filename}</Copy>}
      {a.payments.map((p) => (
        <Card key={p.id}>
          <Copy kind="bold">{pkr(p.amount)}</Copy>
          <Copy>
            {date(p.created)} · {channel(p.method)}
          </Copy>
          <Copy kind="small">{p.reference}</Copy>
        </Card>
      ))}
    </>
  );
  const field = (
    <Field
      label={t("Amount (PKR)", "Raqam (PKR)")}
      value={amount}
      onChangeText={A}
      keyboardType="number-pad"
      inputMode="numeric"
      placeholder="0"
    />
  );
  const privateNote = (
    <Copy kind="small">
      {t(
        "For yourself only. Only authorized administrators and the president may review your request.",
        "Sirf apne liye. Sirf majaz intizamiya aur sadar aap ki darkhwast dekh sakte hain.",
      )}
    </Copy>
  );
  const give = t("Contribute", "Hissa dein"),
    help = titles.request;
  const assistance = w?.cases.find((c) => c.id === caseId);
  const detail = (f: FundSummary) => (
    <>
      <Copy kind="small">{t("Available balance", "Dastiyab raqam")}</Copy>
      <Copy kind="heading">{pkr(f.balance)}</Copy>
      <Entry label={t("Contributions", "Jama raqam")} value={pkr(f.credit)} />
      <Entry label={t("Distributed", "Taqseem shuda")} value={pkr(f.debit)} />
      {!!f.description && <Copy>{f.description}</Copy>}
    </>
  );
  const contents = () => {
    if (!w) return null;
    switch (page) {
      case "fund":
        return (
          fund && (
            <>
              <Card>{detail(fund)}</Card>
              {next(give, () => go("methods"))}
              {next(
                help,
                () => {
                  reset();
                  go("request");
                },
                true,
              )}
              <Row
                title={titles.contributors}
                icon="UsersRound"
                onPress={() => go("contributors")}
              />
            </>
          )
        );
      case "contributors":
        return (
          <>
            <Copy kind="small">
              {t(
                "Names follow each donor’s privacy settings.",
                "Naam har fard ki privacy ke mutabiq dikhaye jatay hain.",
              )}
            </Copy>
            {fund?.contributors.length ? (
              fund.contributors.map((n) => (
                <Card key={n}>
                  <Copy>
                    {n === "Anonymous contributor" ? t(n, "Naam makhfi") : n}
                  </Copy>
                </Card>
              ))
            ) : (
              <Copy>
                {t("No public names yet.", "Abhi koi naam zahir nahi.")}
              </Copy>
            )}
          </>
        );
      case "methods":
        return (
          <>
            <Copy>
              {t(
                "Pay outside the app first, then submit the details.",
                "Pehle app se bahar adaigi karein, phir tafseel darj karein.",
              )}
            </Copy>
            {channels.map((m) => (
              <Row
                icon="Wallet"
                key={m}
                title={channel(m)}
                onPress={() => {
                  choose(m);
                  reset();
                  go("instructions");
                }}
              />
            ))}
          </>
        );
      case "instructions":
        return (
          <>
            <Card>
              <Copy kind="bold">{name(fund)}</Copy>
              <Copy>
                {w.methods[method] ||
                  (method === "Cash"
                    ? t(
                        "Hand your contribution to an authorized administrator.",
                        "Raqam majaz administrator ko dein.",
                      )
                    : t(
                        "Contact administration for verified payment details before sending money.",
                        "Raqam bhejnay se pehle intizamiya se adaigi ki tafseel ki tasdeeq karein.",
                      ))}
              </Copy>
            </Card>
            {next(titles.give, () => go("give"))}
          </>
        );
      case "give":
        return (
          <>
            <Copy>
              {name(fund)} · {channel(method)}
            </Copy>
            {field}
            <Field
              label={
                method === "Cash"
                  ? t("Cash handover details", "Naqad adaigi ki tafseel")
                  : t("Payment reference", "Adaigi ka hawala")
              }
              value={reference}
              onChangeText={R}
              maxLength={120}
            />
            <Row
              title={t("Keep my name private", "Mera naam makhfi rakhein")}
              chosen={anon}
              detail={
                anon
                  ? t(
                      "Only administration sees your name.",
                      "Sirf intizamiya naam dekhegi.",
                    )
                  : t(
                      "Your name follows profile visibility.",
                      "Naam profile ki privacy ke mutabiq nazar aayega.",
                    )
              }
              onPress={() => H(!anon)}
            />
            {next(t("Submit contribution", "Raqam bhejein"), () => {
              if (!valid()) return;
              if (!reference.trim()) {
                E(t("Enter payment details.", "Adaigi ki tafseel likhein."));
                return;
              }
              run({
                op: "donate",
                fundId: selected,
                amount: amount.trim(),
                method,
                anonymous: anon,
                reference: reference.trim(),
              });
            })}
          </>
        );
      case "sent":
        return (
          <>
            <Card>
              <Icon name="Check" color={colors.success} size={32} />
              <Copy>
                {t(
                  "Your contribution is pending. The balance updates when administration verifies payment.",
                  "Aap ki raqam tasdeeq ke baad balance mein shamil hogi.",
                )}
              </Copy>
            </Card>
            {next(titles.donations, () => go("donations", true))}
          </>
        );
      case "donations":
        return (
          <>
            {refresh}
            {!w.donations.length && (
              <Copy>
                {t(
                  "No contributions recorded yet.",
                  "Abhi koi raqam darj nahi hui.",
                )}
              </Copy>
            )}
            {w.donations.map((d) => (
              <Card key={d.id}>
                <View style={row}>
                  <Copy kind="bold">{name(find(d.fundId))}</Copy>
                  <Copy accent>{label(d.status)}</Copy>
                </View>
                <Copy kind="title">{pkr(d.amount)}</Copy>
                <Copy kind="small">
                  {date(d.created)} · {channel(d.method)}
                </Copy>
                <Copy>{d.reference}</Copy>
                {d.anonymous && (
                  <Copy kind="small">{t("Anonymous", "Naam makhfi")}</Copy>
                )}
              </Card>
            ))}
          </>
        );
      case "choose":
        return w.funds.map((f) => (
          <Row
            key={f.id}
            title={name(f)}
            onPress={() => {
              select(f.id);
              reset();
              go("request");
            }}
          />
        ));
      case "request":
        return (
          <>
            <Copy kind="title">{name(fund)}</Copy>
            {privateNote}
            {field}
            <Field
              label={t("Reason", "Wajah")}
              multiline
              maxLength={2500}
              value={reason}
              onChangeText={why}
            />
            <Copy kind="small">
              {t(
                "Optional document · PDF, PNG or JPEG up to 2 MB",
                "Ikhtiyari dastavez · PDF, PNG ya JPEG 2 MB tak",
              )}
            </Copy>
            {doc ? (
              <Row
                title={doc.name}
                detail={t("Remove document", "Dastavez hataein")}
                onPress={() => D(undefined)}
              />
            ) : (
              next(t("Attach document", "Dastavez lagayein"), attach, true)
            )}
            {next(t("Review request", "Darkhwast dekhein"), () => {
              if (!valid()) return;
              if (!reason.trim()) {
                E(t("Enter your reason.", "Wajah likhein."));
                return;
              }
              go("confirm");
            })}
          </>
        );
      case "confirm":
        return (
          <>
            <Card>
              <Copy kind="title">
                {name(fund)} · {pkr(amount.trim())}
              </Copy>
              <Copy>{reason}</Copy>
              {doc && <Copy kind="small">{doc.name}</Copy>}
            </Card>
            {privateNote}
            {next(t("Submit request", "Darkhwast bhejein"), () =>
              run({
                op: "request",
                fundId: selected,
                amount: amount.trim(),
                reason: reason.trim(),
                document: doc,
              }),
            )}
            {next(t("Edit request", "Tabdeeli karein"), back, true)}
          </>
        );
      case "requests":
        return (
          <>
            {refresh}
            {!w.cases.length && (
              <Copy>{t("No requests yet.", "Abhi koi darkhwast nahi.")}</Copy>
            )}
            {w.cases.map((a) => (
              <Row
                key={a.id}
                title={name(find(a.fundId)) + " · " + pkr(a.amount)}
                detail={date(a.created) + " · " + label(a.status)}
                onPress={() => {
                  C(a.id);
                  go("payments");
                }}
              />
            ))}
            {next(help, () => go("choose"))}
          </>
        );
      case "payments":
        return assistance && payment(assistance);
    }
  };
  return (
    <>
      {!w && !error && <ActivityIndicator color={colors.coral} />}
      {!page && issues}
      {w && (
        <View
          aria-hidden={!!page}
          pointerEvents={page ? "none" : "auto"}
          style={{ gap: tokens.space.md }}
        >
          <View style={row}>
            <Copy kind="small">
              {t("Available by fund", "Har fund ki raqam")}
            </Copy>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Refresh", "Taza karein")}
              disabled={busy}
              onPress={() => run({ op: "read" })}
              style={{ padding: tokens.space.sm }}
            >
              <Icon name="RefreshCw" color={colors.coral} />
            </Pressable>
          </View>
          {w.funds.map((f) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              accessibilityLabel={name(f)}
              onPress={() => {
                select(f.id);
                go("fund");
              }}
            >
              <Card style={{ gap: tokens.space.sm, padding: tokens.space.md }}>
                <View style={row}>
                  <Copy kind="title">{name(f)}</Copy>
                  <Icon name="ChevronRight" color={colors.coral} />
                </View>
                <Copy kind="heading">{pkr(f.balance)}</Copy>
                {Number(f.credit) > 0 && (
                  <View
                    style={{
                      height: 5,
                      backgroundColor: colors.rule,
                      borderRadius: tokens.radius.pill,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        height: 5,
                        width: `${(100 * Number(f.balance)) / Number(f.credit)}%`,
                        backgroundColor: colors.coral,
                        borderRadius: tokens.radius.pill,
                      }}
                    />
                  </View>
                )}
                <View style={row}>
                  <Copy kind="small">
                    {t("Received", "Jama")} {pkr(f.credit)}
                  </Copy>
                  <Copy kind="small">
                    {t("Distributed", "Taqseem")} {pkr(f.debit)}
                  </Copy>
                </View>
              </Card>
            </Pressable>
          ))}
          {next(help, () => go("choose"))}
          <Row
            title={titles.donations}
            icon="History"
            onPress={() => go("donations")}
          />
          <Row
            title={titles.requests}
            icon="LockKeyhole"
            onPress={() => go("requests")}
          />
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
                onPress={all}
                disabled={busy}
              >
                <Copy accent>{t("All funds", "Tamam funds")}</Copy>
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
              {page && <Copy kind="heading">{titles[page]}</Copy>}
              {!!notice && <Copy accent>{notice}</Copy>}
              {contents()}
              {busy && <ActivityIndicator color={colors.coral} />}
              {issues}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
