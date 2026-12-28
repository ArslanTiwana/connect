import { useEffect, useState, useEffectEvent } from "react";
import { Image, View, Modal, ScrollView } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  type Governance,
  type Candidate,
  type Election,
  type Change,
} from "../../../governance";
import { request } from "@/lib/member";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { Copy, Field, Row, Entry } from "./MemberUI";
import { Action, Card } from "./ui";
const phases: Record<Election["stage"], string> = {
  Draft: "Tayyari",
  Scheduled: "Tareekh tay hai",
  Nominations: "Naamzadgi",
  Review: "Jaanch",
  Voting: "Voting jaari hai",
  Closed: "Voting band hai",
  Unopposed: "Bila muqabla",
  Pending: "Naya schedule darkaar hai",
  Certified: "Tasdeeq shuda",
  Cancelled: "Mansookh",
};
const when = (date: string) =>
  new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }) + " PKT";
async function load(change: Change, token: string) {
  const reply = await request({ op: "governance", change }, token);
  if (!reply.governance) throw Error();
  return reply.governance;
}
export default function Elections({
  token,
  expired,
}: {
  token: string;
  expired: () => void;
}) {
  const ur = useLanguage().language === "romanUrdu",
    t = (en: string, roman: string) => (ur ? roman : en);
  const { colors } = useTheme();
  const [data, set] = useState<Governance>(),
    [busy, B] = useState(true),
    [issue, E] = useState(false),
    [notice, N] = useState("");
  const [choice, C] = useState<Candidate>(),
    [dialog, M] = useState(""),
    [form, F] = useState(""),
    [intro, I] = useState(""),
    [manifesto, A] = useState(""),
    [photo, P] = useState<string>(),
    [message, S] = useState(""),
    [anonymous, H] = useState(false);
  const expire = useEffectEvent(expired);
  useEffect(() => {
    let live = true;
    load({ op: "read" }, token)
      .then((v) => {
        if (live) set(v);
      })
      .catch((error) => {
        if (live && error?.message === "expired") expire();
        else if (live) E(true);
      })
      .finally(() => {
        if (live) B(false);
      });
    return () => {
      live = false;
    };
  }, [token]);
  async function run(change: Change) {
    if (busy) return;
    B(true);
    E(false);
    M("");
    N("");
    try {
      const v = await load(change, token);
      set(v);
      F("");
      I("");
      A("");
      P(undefined);
      S("");
      H(false);
      C(undefined);
      if (change.op === "vote")
        N(
          t(
            "Vote recorded. Your choice is final.",
            "Vote darj ho gaya. Tabdeeli mumkin nahi.",
          ),
        );
      if (change.op === "nominate")
        N(
          t(
            "Nomination submitted for eligibility review.",
            "Naamzadgi jaanch ke liye bhej di gayi.",
          ),
        );
      if (change.op === "support")
        N(
          v.office
            ? t("Support recorded privately.", "Himayat makhfi darj ho gayi.")
            : t(
                "Early election initiated.",
                "Waqt se pehle intikhab shuru ho gaya.",
              ),
        );
      if (change.op === "concern")
        N(
          t(
            "Sent privately to the president.",
            "Sadar ko paigham bhej diya gaya.",
          ),
        );
    } catch (e) {
      if (e instanceof Error && e.message === "expired") expired();
      else E(true);
    } finally {
      B(false);
    }
  }
  async function pick() {
    try {
      const image = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        quality: 0.5,
      });
      if (image.canceled) return;
      const value = image.assets[0].base64?.split(",").at(-1);
      if (
        !value ||
        value.length > 184900 ||
        !/^\/9j\/|^iVBORw0KGgo/.test(value)
      )
        throw Error();
      P(
        "data:image/" +
          (value.startsWith("/") ? "jpeg" : "png") +
          ";base64," +
          value,
      );
      N("");
    } catch {
      N(
        t(
          "Choose a smaller JPEG or PNG under 130 KB.",
          "130 KB se choti JPEG ya PNG chunein.",
        ),
      );
    }
  }
  const r = data?.current,
    office = data?.office;
  const cancel = t("Cancel", "Mansookh karein");
  const support = t("Support no confidence", "Adam-e-aitmaad ki himayat");
  const candidate = (c: Candidate) => (
    <View key={c.id} style={{ gap: tokens.space.sm }}>
      {c.photo && (
        <Image
          source={{ uri: c.photo }}
          style={{ width: 72, height: 72, borderRadius: 36 }}
        />
      )}
      <Copy kind="title">{c.name}</Copy>
      {!!c.intro && <Copy>{c.intro}</Copy>}
      {!!c.manifesto && (
        <Entry label={t("Manifesto", "Manshoor")} value={c.manifesto} />
      )}
      {r?.stage === "Voting" && r.eligible && !r.voted && (
        <Action
          label={t("Vote for ", "Vote dein — ") + c.name}
          onPress={() => {
            C(c);
            M("vote");
          }}
          disabled={busy}
        />
      )}
    </View>
  );
  return (
    <>
      <Action
        secondary
        label={
          busy ? t("Loading…", "Intizaar karein…") : t("Refresh", "Taza karein")
        }
        onPress={() => run({ op: "read" })}
        disabled={busy}
      />
      {issue && (
        <Copy accent>
          {t(
            "Election access or status has changed. Refresh before retrying.",
            "Intikhab ki soorat badal gayi hai. Dobara koshish se pehle refresh karein.",
          )}
        </Copy>
      )}
      {!!notice && (
        <Copy kind="bold" accent>
          {notice}
        </Copy>
      )}
      {data && (
        <>
          {office ? (
            <Card>
              <Copy kind="small">{t("President", "Sadar")}</Copy>
              <Copy kind="title">{office.name}</Copy>
              <Copy>
                {when(office.start)} – {when(office.end)}
              </Copy>
            </Card>
          ) : (
            <Copy>
              {data.temporary
                ? t(
                    "Temporary administrative supervision",
                    "Aarzi nigrani intizamiya ke paas hai",
                  )
                : t(
                    "No president elected yet.",
                    "Abhi sadar ka intikhab nahi hua.",
                  )}
            </Copy>
          )}
          {r ? (
            <Card>
              <Copy kind="title">{ur ? phases[r.stage] : r.stage}</Copy>
              {r.schedule && (
                <>
                  <Entry
                    label={t("Nominations", "Naamzadgi")}
                    value={
                      when(r.schedule.nominate) +
                      " – " +
                      when(r.schedule.review)
                    }
                  />
                  <Entry
                    label={t("Voting", "Voting")}
                    value={
                      when(r.schedule.open) + " – " + when(r.schedule.close)
                    }
                  />
                </>
              )}
              {r.stage === "Nominations" && r.canNominate && (
                <Action
                  label={t("Nominate myself", "Apni naamzadgi")}
                  onPress={() => F("nominate")}
                />
              )}
              {form === "nominate" && r.canNominate && (
                <>
                  <Copy>
                    {t(
                      "Only adult male members may stand. All details below are optional.",
                      "Sirf baligh mard umeedwar ban sakte hain. Neechay ki tafseel ikhtiyari hai.",
                    )}
                  </Copy>
                  <Field
                    label={t("Introduction", "Taaruf")}
                    multiline
                    maxLength={500}
                    value={intro}
                    onChangeText={I}
                  />
                  <Field
                    label={t("Manifesto", "Manshoor")}
                    multiline
                    maxLength={3000}
                    value={manifesto}
                    onChangeText={A}
                  />
                  {photo && (
                    <Image
                      source={{ uri: photo }}
                      style={{ width: 80, height: 80 }}
                    />
                  )}
                  <Action
                    secondary
                    label={
                      photo
                        ? t("Remove photo", "Tasveer hatayein")
                        : t("Add photograph", "Tasveer lagayein")
                    }
                    onPress={() => (photo ? P(undefined) : pick())}
                  />
                  <Action
                    disabled={busy}
                    label={t("Submit nomination", "Naamzadgi bhejein")}
                    onPress={() =>
                      run({ op: "nominate", id: r.id, intro, manifesto, photo })
                    }
                  />
                  <Action secondary label={cancel} onPress={() => F("")} />
                </>
              )}
              {r.mine && (
                <Entry
                  label={t("My nomination", "Meri naamzadgi")}
                  value={
                    ur
                      ? {
                          Pending: "Jaanch jaari",
                          Approved: "Manzoor",
                          Rejected: "Na manzoor",
                        }[r.mine.status]
                      : r.mine.status
                  }
                />
              )}
              {r.rollApproved && (
                <Copy>
                  {t("Turnout", "Vote darj hue")} {r.turnout} / {r.roll}
                </Copy>
              )}
              {r.stage === "Voting" && (
                <Copy kind="bold">
                  {r.voted
                    ? t("Vote recorded", "Vote darj ho gaya")
                    : r.eligible
                      ? t(
                          "Secret ballot. Choose one candidate.",
                          "Makhfi voting. Aik umeedwar chunein.",
                        )
                      : t(
                          "You are not on this voter list. Contact administration.",
                          "Aap ka naam voter list mein nahi. Intizamiya se rabta karein.",
                        )}
                </Copy>
              )}
              {r.stage === "Pending" && (
                <Copy>
                  {r.candidates.length > 1
                    ? t(
                        "No votes were cast. A new voting date will be announced.",
                        "Koi vote nahi para. Voting ki nayi tareekh ka elaan hoga.",
                      )
                    : t(
                        "No candidates qualified. Nominations will reopen.",
                        "Koi umeedwar ahl nahi tha. Naamzadgi dobara khulay gi.",
                      )}
                </Copy>
              )}
              {["Closed", "Unopposed"].includes(r.stage) && (
                <Copy>
                  {t("Awaiting certification.", "Tasdeeq ka intizaar hai.")}
                </Copy>
              )}
              {!!r.candidates.length && (
                <Copy kind="bold">{t("Candidates", "Umeedwar")}</Copy>
              )}
              {r.candidates.map(candidate)}
            </Card>
          ) : (
            <Card>
              <Copy kind="bold">
                {t(
                  "No election is in progress.",
                  "Filhaal koi intikhab jaari nahi.",
                )}
              </Copy>
              <Copy kind="small">
                {t(
                  "When an election opens, you can check your voter status and review the candidates here.",
                  "Intikhab shuru honay par yahan voter ki haisiyat aur umeedwaron ki tafseel dekhein.",
                )}
              </Copy>
            </Card>
          )}
          {office && (
            <>
              {office.threshold > 0 && (
                <Card>
                  <Copy kind="title">
                    {t("No confidence", "Adam-e-aitmaad")}
                  </Copy>
                  <Copy>
                    {office.support} / {office.threshold}{" "}
                    {t("confidential endorsements", "makhfi himayatein")}
                  </Copy>
                  <Copy kind="small">
                    {t(
                      "Reaching the threshold starts an early election.",
                      "Matlooba tadaad par waqt se pehle intikhab shuru hoga.",
                    )}
                  </Copy>
                  {office.supported ? (
                    <Copy>{t("Support recorded", "Himayat darj ho gayi")}</Copy>
                  ) : (
                    office.canSupport && (
                      <Action
                        secondary
                        label={support}
                        disabled={busy}
                        onPress={() => M("support")}
                      />
                    )
                  )}
                </Card>
              )}
              {form === "concern" ? (
                <Card>
                  <Field
                    label={t("Private concern", "Makhfi paigham")}
                    value={message}
                    onChangeText={S}
                    maxLength={2500}
                    multiline
                  />
                  <Row
                    title={t(
                      "Hide my name from the president",
                      "Sadar se mera naam chupayein",
                    )}
                    chosen={anonymous}
                    onPress={() => H(!anonymous)}
                  />
                  <Copy kind="small">
                    {t(
                      "An authorized super admin may identify the sender.",
                      "Super admin bhejnay walay ko pehchan sakta hai.",
                    )}
                  </Copy>
                  <Action
                    label={t("Send privately", "Makhfi bhejein")}
                    disabled={busy || !message.trim()}
                    onPress={() => run({ op: "concern", message, anonymous })}
                  />
                  <Action label={cancel} secondary onPress={() => F("")} />
                </Card>
              ) : (
                <Row
                  title={t("Write to the president", "Sadar ko likhein")}
                  onPress={() => F("concern")}
                  icon="Mail"
                />
              )}
            </>
          )}
          {!!data.history.length && (
            <Copy kind="title">
              {t("Certified results", "Tasdeeq shuda nataij")}
            </Copy>
          )}
          {data.history.map((e) => (
            <Card key={e.id}>
              <Copy kind="small">{when(e.certified!)}</Copy>
              {e.candidates.map((c) => (
                <Entry
                  key={c.id}
                  label={c.name}
                  value={
                    e.candidates.length === 1
                      ? t("Elected unopposed", "Bila muqabla muntakhib")
                      : String(c.votes) +
                        (e.winner === c.id
                          ? t(" — Elected", " — Muntakhib")
                          : "")
                  }
                />
              ))}
            </Card>
          ))}
        </>
      )}
      <Modal visible={!!dialog} transparent onRequestClose={() => M("")}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.canvas,
            justifyContent: "center",
            padding: tokens.space.lg,
          }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          >
            <Card>
              <Copy kind="title">
                {dialog === "vote"
                  ? t("Vote for ", "Vote dein — ") + choice?.name + "?"
                  : support + "?"}
              </Copy>
              <Copy>
                {dialog === "vote"
                  ? t(
                      "Your secret vote cannot be changed once confirmed.",
                      "Tasdeeq ke baad vote tabdeel nahi ho sakta.",
                    )
                  : t(
                      "Your endorsement is confidential and final.",
                      "Aap ki himayat makhfi aur hatmi hai.",
                    )}
              </Copy>
              <Action
                label={
                  dialog === "vote"
                    ? t("Confirm vote", "Vote ki tasdeeq")
                    : t("Confirm support", "Himayat ki tasdeeq")
                }
                disabled={busy}
                onPress={() => {
                  if (dialog === "vote" && choice && r)
                    run({ op: "vote", candidate: choice.id, id: r.id });
                  else if (dialog === "support" && office)
                    run({ op: "support", id: office.election });
                }}
              />
              <Action label={cancel} secondary onPress={() => M("")} />
            </Card>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
