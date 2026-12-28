import { useEffect, useEffectEvent, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Picker from "expo-image-picker";
import { useLanguage } from "@/i18n";
import { useTheme, tokens } from "@/theme";
import { request } from "@/lib/member";
import Icon from "./Icon";
import { Row, Field, Copy, Entry } from "./MemberUI";
import { Action, Card } from "./ui";
import {
  activeProfile,
  adFields,
  blankAd,
  blankBusiness,
  blankRole,
  categoryName,
  channels,
  hasContact,
  matchesProfile,
  submission,
  validContact,
  validSite,
  type Ad,
  type Business,
  type Change,
  type Channels,
  type Details,
  type Listing,
  type Network,
  type Occupation,
  type Profile,
  type Type,
} from "../../../network";

const row = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "space-between" as const,
  gap: tokens.space.sm,
};
const wrap = {
  ...row,
  flexWrap: "wrap" as const,
  justifyContent: "flex-start" as const,
};
const stack = { gap: tokens.space.md };
const translator = (ur: boolean) => (en: string, roman: string) =>
  ur ? roman : en;
const phrases: Record<string, string> = {
  Profession: "Pesha",
  Business: "Karobar",
  Technology: "Technology",
  Education: "Taleem",
  Agriculture: "Zaraat",
  Health: "Sehat",
  Trade: "Tijarat",
  Other: "Deegar",
  Phone: "Phone",
  Email: "Email",
  Help: "Madad",
  Job: "Naukri",
  Internship: "Internship",
  Private: "Makhfi",
  Profile: "Sirf profile",
  Directory: "Directory",
  Closed: "Band",
  Published: "Shaya shuda",
  Pending: "Jaizay mein",
  Rejected: "Mustarad",
};
async function load(token: string, change: Change) {
  const n = (await request({ op: "network", change }, token)).network;
  if (!n) throw Error("offline");
  return n;
}
export function WorkSummary({
  profile,
  preview = false,
}: {
  profile: Pick<Profile, "details" | "name" | "visibility">;
  preview?: boolean;
}) {
  const t = translator(useLanguage().language === "romanUrdu"),
    d = profile.details,
    b = d.business;
  return (
    <Card>
      <Copy kind="title">{t("Professional profile", "Pesha war profile")}</Copy>
      <Copy kind="bold">{profile.name}</Copy>
      {d.roles.map((r, i) => (
        <View key={i}>
          <Copy>
            {[r.role, r.employer, r.experience].filter(Boolean).join(" / ")}
          </Copy>
          {preview && !!r.link && <Copy>{r.link}</Copy>}
        </View>
      ))}
      <Entry label={t("Skills", "Maharatein")} value={d.skills} />
      <Entry label={t("Education", "Taleem")} value={d.education} />
      {b && <Entry label={t("Business", "Karobar")} value={b.name} />}
      {preview && (
        <>
          <Copy>
            {profile.visibility === "Directory"
              ? t("In directory", "Directory mein")
              : t("Profile only", "Sirf profile")}
          </Copy>
          {b && (
            <Copy>
              {[b.description, b.location, b.website]
                .filter(Boolean)
                .join(" / ")}
            </Copy>
          )}
          {[
            ...channels(d.contact),
            ...channels(b?.contact || { phone: "", email: "", whatsapp: "" }),
          ].map(([label, value], i) => (
            <Entry key={i} label={label} value={value} />
          ))}
        </>
      )}
    </Card>
  );
}
function Photo({
  image,
  member,
  token,
}: {
  image: string;
  member: string;
  token: string;
}) {
  const { colors } = useTheme(),
    t = translator(useLanguage().language === "romanUrdu");
  const [src, S] = useState(""),
    [ratio, R] = useState(1.5);
  useEffect(() => {
    if (image.startsWith("data:")) return;
    let live = true;
    load(token, { op: "image", member, image })
      .then((x) => {
        if (live) S(x.image || "error");
      })
      .catch(() => {
        if (live) S("error");
      });
    return () => {
      live = false;
    };
  }, [token, member, image]);
  const uri = image.startsWith("data:") ? image : src;
  if (uri === "error")
    return <Copy>{t("Photo unavailable", "Tasveer dastiyab nahi")}</Copy>;
  if (!uri) return <ActivityIndicator color={colors.coral} />;
  return (
    <Image
      accessibilityLabel={
        image === "portrait"
          ? t("Member photo", "Rukn ki tasveer")
          : t("Business photo", "Karobar ki tasveer")
      }
      source={{ uri }}
      onLoad={({ nativeEvent: { source } }) => {
        if (source?.height && source.width) R(source.width / source.height);
      }}
      resizeMode={image === "portrait" ? "cover" : "contain"}
      style={
        image === "portrait"
          ? { height: 66, width: 66, borderRadius: 33 }
          : {
              width: "100%",
              aspectRatio: ratio,
              maxHeight: 580,
              borderRadius: tokens.radius.md,
            }
      }
    />
  );
}
type Page =
  | "find"
  | "profile"
  | "business"
  | "contact"
  | "external"
  | "edit"
  | "role"
  | "privacy"
  | "consent"
  | "company"
  | "photos"
  | "remove"
  | "jobs"
  | "help"
  | "post"
  | "new"
  | "delete"
  | "close";
type Props = {
  self: string;
  initial: string;
  token: string;
  expired: () => void;
  occupation: string;
  education: string;
};
export function ProfessionalNetwork({
  self,
  initial,
  token,
  expired,
  occupation,
  education,
}: Props) {
  const { colors } = useTheme(),
    ur = useLanguage().language === "romanUrdu",
    t = translator(ur),
    local = (x: string) => (ur ? phrases[x] || x : x);
  const [data, D] = useState<Network>(),
    [pages, nav] = useState<Page[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [note, N] = useState(""),
    [query, Q] = useState(""),
    [skill, S] = useState(""),
    [filter, F] = useState(""),
    [byBusiness, setByBusiness] = useState(false),
    [type, H] = useState("");
  const [member, K] = useState(initial),
    [draft, P] = useState<Profile>(),
    [role, R] = useState<Occupation>(blankRole),
    [index, J] = useState(-1),
    [company, C] = useState<Business>(blankBusiness);
  const [ad, A] = useState<Ad>(() => blankAd("Job")),
    [listing, L] = useState(""),
    [methods, M] = useState<[string, string, string][]>([]),
    [link, U] = useState<string[]>([]);
  const page = pages.at(-1),
    me = data?.profiles.find((x) => x.member === self),
    entry = data?.profiles.find((x) => x.member === member),
    item = data?.listings.find((x) => x.id === listing);
  const labels: Record<Page, string> = {
    find: t("Find professionals", "Pesha war afraad talaash karein"),
    profile: t("Professional details", "Peshay ki tafseel"),
    business: t("Business", "Karobar"),
    contact: t("Shared contact details", "Rabitay ki tafseel"),
    external: t("External contact", "Bahar rabita"),
    edit: t("My professional profile", "Meri pesha war profile"),
    role:
      index === -1
        ? t("Add occupation", "Pesha shamil karein")
        : t("Edit occupation", "Pesha badlein"),
    privacy: t("Directory settings", "Directory ki settings"),
    consent: t("Share your identity?", "Apni pehchan dikhayein?"),
    company: t("Edit business", "Karobar ki tafseel"),
    photos: t("Business details", "Karobar ki maloomat"),
    remove: t("Remove business?", "Karobar hatayein?"),
    jobs: t("Opportunities", "Mawaqay"),
    help: t("Professional help", "Pesha war madad"),
    post: item ? local(item.kind) : t("Details", "Tafseel"),
    new: listing
      ? t("Edit listing", "Tafseel badlein")
      : ad.kind === "Help"
        ? t("Ask for help", "Madad maangein")
        : t("New opportunity", "Naya mauqa"),
    delete: t("Delete listing?", "Isay hatayein?"),
    close: t("Close listing?", "Isay band karein?"),
  };
  function clear() {
    N("");
    E("");
  }
  function go(p: Page) {
    clear();
    nav((v) => [...v, p]);
  }
  function back() {
    clear();
    nav((v) => v.slice(0, -1));
  }
  function home() {
    clear();
    nav([]);
    F("");
    Q("");
    S("");
    H("");
  }
  function fail(e: Error) {
    if (e.message === "expired") {
      expired();
      return;
    }
    E(
      e.message === "conflict"
        ? t(
            "This record changed. Refresh and try again.",
            "Record badal gaya. Refresh karein.",
          )
        : e.message === "unavailable"
          ? t(
              "This record is unavailable. Check permissions or refresh.",
              "Yeh record dastiyab nahi. Refresh karein.",
            )
          : t(
              "Check your information and connection, then try again.",
              "Maloomat aur internet check kar ke dobara koshish karein.",
            ),
    );
  }
  function ready(n: Network) {
    D(n);
    if (initial) {
      const p = n.profiles.find((x) => x.member === initial);
      if (!p)
        E(
          t(
            "This profile is no longer shared.",
            "Yeh profile ab nazar nahi aa sakti.",
          ),
        );
      else if (initial === self) {
        P(p);
        go("edit");
      } else go("profile");
    }
  }
  const openInitial = useEffectEvent(ready),
    initialError = useEffectEvent(fail);
  useEffect(() => {
    let live = true;
    load(token, { op: "read", target: initial || undefined })
      .then((n) => {
        if (live) openInitial(n);
      })
      .catch((e) => {
        if (live) initialError(e);
      });
    return () => {
      live = false;
    };
  }, [token, initial]);
  async function run(change: Change, success = "") {
    if (busy) return;
    clear();
    B(true);
    try {
      const n = await load(token, change);
      D(n);
      if (change.op === "save") home();
      if (["delete", "close", "create", "edit"].includes(change.op)) {
        nav((v) => v.slice(0, 1));
        Q("");
        H("");
      }
      if (change.op === "read" && !data) ready(n);
      N(success);
    } catch (e) {
      fail(e as Error);
    } finally {
      B(false);
    }
  }
  const button = (
    label: string,
    onPress: () => void,
    primary = false,
    disabled = false,
    selected = false,
  ) => (
    <Action
      key={label}
      label={label}
      onPress={onPress}
      secondary={!primary}
      selected={selected}
      disabled={disabled || busy}
    />
  );
  const message = (
    <>
      {!!error && <Copy accent>{error}</Copy>}
      {!!note && <Copy accent>{note}</Copy>}
      {busy && <ActivityIndicator color={colors.coral} />}
    </>
  );
  const refresh = button(t("Refresh", "Taza karein"), () =>
    run({ op: "read", target: initial || undefined }),
  );
  if (!data || !me)
    return (
      <>
        {message}
        {error ? refresh : <ActivityIndicator color={colors.coral} />}
      </>
    );
  const { profiles, categories, listings } = data;
  const name = (id: string) => local(categoryName(categories, id));
  const contact = t("Contact", "Rabita"),
    save = t("Save", "Mehfooz karein"),
    cancel = t("Cancel", "Mansookh");
  const people = profiles.filter((p) => p.visibility === "Directory"),
    active = listings.filter((l) => l.state === "Published");
  const roleLine = (p: Profile) =>
    p.details.roles.map((x) => x.role).join(", ") ||
    p.details.business?.name ||
    p.details.skills ||
    p.details.education;
  function person(p: Profile) {
    K(p.member);
    go("profile");
  }
  function post(x: Listing) {
    L(x.id);
    go("post");
  }
  function compose(kind: Type, x?: Listing) {
    L(x?.id || "");
    A(x ? adFields(x) : blankAd(kind));
    go("new");
  }
  function open(url: string, label: string, value: string) {
    U([label, value, url]);
    go("external");
  }
  function contacts(c: Channels, links: string[] = []) {
    M([
      ...channels(c),
      ...links
        .filter(Boolean)
        .map((v): [string, string, string] => [
          t("Professional link", "Pesha war link"),
          v,
          v,
        ]),
    ]);
    go("contact");
  }
  function profile(change: Partial<Details>) {
    if (draft) P({ ...draft, details: { ...draft.details, ...change } });
  }
  function changeCompany(patch: Partial<Business>) {
    C({ ...company, ...patch });
  }
  function category(
    kind: "Profession" | "Business",
    value: string,
    onChange: (v: string) => void,
    search = false,
  ) {
    return (
      <View style={{ gap: tokens.space.sm }}>
        <Copy kind="bold">{t("Category", "Qism")}</Copy>
        <View style={wrap}>
          {search &&
            button(t("All", "Sab"), () => onChange(""), false, false, !value)}
          {categories
            .filter(
              (c) => c.kind === kind && (c.active || search || c.id === value),
            )
            .map((c) => (
              <Action
                label={local(c.name)}
                key={c.id}
                onPress={() => onChange(c.id)}
                secondary
                selected={value === c.id}
              />
            ))}
        </View>
      </View>
    );
  }
  const contactFields = (v: Channels, onChange: (c: Channels) => void) => (
    <>
      <Copy kind="title">{labels.contact}</Copy>
      <Copy kind="small">
        {t(
          "Only enter contacts you want to share. If a number or email matches your personal profile, its privacy settings still apply.",
          "Sirf woh rabita dein jo dikhana chahte hain. Profile ke number ya email par pehle wali privacy lagu hogi.",
        )}
      </Copy>
      {(["phone", "whatsapp", "email"] as const).map((k) => (
        <Field
          key={k}
          label={
            k === "phone"
              ? t("Phone", "Phone")
              : k === "email"
                ? "Email"
                : "WhatsApp"
          }
          autoCapitalize="none"
          keyboardType={k === "email" ? "email-address" : "phone-pad"}
          placeholder={
            k === "email"
              ? ""
              : t(
                  "Local or international number",
                  "Pakistani ya bain ul aqwami number",
                )
          }
          maxLength={k === "email" ? 254 : 24}
          value={v[k]}
          onChangeText={(x) => onChange({ ...v, [k]: x })}
        />
      ))}
      {!validContact(v) && (
        <Copy accent>
          {t(
            "Check your phone numbers and email.",
            "Number aur email check karein.",
          )}
        </Copy>
      )}
    </>
  );
  async function pick() {
    B(true);
    clear();
    try {
      const r = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: 4 - company.images.length,
        base64: true,
        quality: 0.8,
      });
      if (r.canceled) return;
      const images = company.images.concat(
        r.assets.map((asset) => {
          const raw = asset.base64?.split(",").at(-1);
          if (!raw || !/^\/9j\/|^iVBORw0KGgo/.test(raw)) throw Error();
          return (
            "data:image/" +
            (raw.startsWith("/") ? "jpeg" : "png") +
            ";base64," +
            raw
          );
        }),
      );
      if (
        images.length > 4 ||
        images.reduce((n, i) => n + (i.startsWith("data:") ? i.length : 0), 0) >
          2800000
      )
        throw Error();
      changeCompany({ images });
    } catch {
      E(
        t(
          "Select up to four JPEG or PNG photos, 2 MB in total.",
          "Chaar tak JPEG ya PNG tasveerein chunein. Kul 2 MB tak.",
        ),
      );
    } finally {
      B(false);
    }
  }
  const noContact = t(
    "No contact methods shared with you.",
    "Aap se koi rabita share nahi kiya gaya.",
  );
  const empty = t(
    "No matches. Try clearing the filters.",
    "Koi nateeja nahi. Filters hata kar dekhein.",
  );
  const find = (p: Profile) => (
    <Row
      key={p.member}
      title={p.name}
      detail={[roleLine(p), p.details.business?.name, p.details.skills]
        .filter((x, i, a) => x && a.indexOf(x) === i)
        .join(" / ")}
      icon="UserRound"
      onPress={() => person(p)}
    />
  );
  const add = t("Add occupation", "Pesha shamil karein");
  const cleared = () => {
    Q("");
    F("");
    setByBusiness(false);
    S("");
    H("");
  };
  function render(p: Page) {
    if (p === "find") {
      const matches = people.filter(
        (x) =>
          (!byBusiness || !!x.details.business) &&
          matchesProfile(x, categories, query, skill, filter),
      );
      return (
        <>
          <Field
            label={t("Search", "Talaash")}
            placeholder={t(
              "Member, profession or business",
              "Naam, pesha ya karobar",
            )}
            value={query}
            onChangeText={Q}
          />
          <Field label={t("Skill", "Maharat")} value={skill} onChangeText={S} />
          <View style={wrap}>
            {button(
              local("Profession"),
              () => {
                setByBusiness(false);
                F("");
              },
              false,
              false,
              !byBusiness,
            )}
            {button(
              local("Business"),
              () => {
                setByBusiness(true);
                F("");
              },
              false,
              false,
              byBusiness,
            )}
          </View>
          {category(byBusiness ? "Business" : "Profession", filter, F, true)}
          <View style={row}>
            <Copy kind="bold">
              {matches.length === 1
                ? t("1 result", "1 nateeja")
                : matches.length + t(" results", " nataij")}
            </Copy>
            {button(t("Clear filters", "Filters hatayein"), cleared)}
          </View>
          {matches.map(find)}
          {!matches.length && (
            <Copy>
              {people.length
                ? empty
                : t(
                    "No one has joined the directory yet.",
                    "Abhi koi directory mein shamil nahi hua.",
                  )}
            </Copy>
          )}
          {refresh}
        </>
      );
    }
    if (p === "profile" && entry) {
      const d = entry.details,
        b = d.business;
      return (
        <>
          <View style={{ ...row, justifyContent: "flex-start" }}>
            {entry.portrait && (
              <Photo token={token} member={member} image="portrait" />
            )}
            <Copy kind="title">{entry.name}</Copy>
          </View>
          {d.roles.map((r, i) => (
            <Card key={i}>
              <Copy kind="title">{r.role}</Copy>
              <Copy accent>{name(r.category)}</Copy>
              <Entry label={t("Employer", "Idara")} value={r.employer} />
              <Entry label={t("Experience", "Tajurba")} value={r.experience} />
              {!!r.link &&
                button(t("Professional link", "Pesha war link"), () =>
                  open(
                    r.link,
                    t("Professional link", "Pesha war link"),
                    r.link,
                  ),
                )}
            </Card>
          ))}
          <Entry label={t("Skills", "Maharatein")} value={d.skills} />
          <Entry label={t("Education", "Taleem")} value={d.education} />
          {b && (
            <Row
              title={b.name}
              detail={labels.business + " / " + name(b.category)}
              icon="Building2"
              onPress={() => go("business")}
            />
          )}
          {button(
            contact,
            () =>
              contacts(
                d.contact,
                d.roles.map((r) => r.link),
              ),
            true,
          )}
        </>
      );
    }
    if (p === "business" && entry?.details.business) {
      const b = entry.details.business;
      return (
        <>
          <Copy kind="title">{b.name}</Copy>
          <Copy accent>{name(b.category)}</Copy>
          <Entry label={t("Owner", "Maalik")} value={entry.name} />
          <Copy>{b.description}</Copy>
          <Entry label={t("Location", "Jagah")} value={b.location} />
          {b.images.map((img) => (
            <Photo key={img} member={member} token={token} image={img} />
          ))}
          {!!b.website &&
            button(t("Website", "Website"), () =>
              open(b.website, "Website", b.website),
            )}
          {button(contact, () => contacts(b.contact), true)}
        </>
      );
    }
    if (p === "contact")
      return (
        <>
          {methods.map(([title, value, url], i) => (
            <Row
              key={i}
              title={local(title)}
              detail={value}
              icon={
                title === "Email"
                  ? "Mail"
                  : title === "WhatsApp" || title === "Phone"
                    ? "Phone"
                    : "Globe"
              }
              onPress={() => open(url, local(title), value)}
            />
          ))}
          {!methods.length && <Copy>{noContact}</Copy>}
        </>
      );
    if (p === "external")
      return (
        <>
          <Copy kind="title">{link[0]}</Copy>
          <Copy>{link[1]}</Copy>
          <Copy>
            {t(
              "Continue in another app or browser?",
              "Doosri app ya browser mein kholein?",
            )}
          </Copy>
          {button(
            t("Continue", "Aagay"),
            async () => {
              try {
                await Linking.openURL(link[2]);
              } catch {
                E(t("No compatible app found.", "Munasib app nahi mili."));
              }
            },
            true,
          )}
          {button(cancel, back)}
        </>
      );

    if (p === "edit" && draft) {
      const d = draft.details;
      return (
        <>
          <Row
            title={labels.privacy}
            detail={local(draft.visibility)}
            icon="ShieldCheck"
            onPress={() => go("privacy")}
          />
          <Copy kind="title">{t("Occupations", "Peshay")}</Copy>
          {d.roles.map((r, i) => (
            <Row
              key={i}
              title={r.role}
              detail={[name(r.category), r.employer, r.experience]
                .filter(Boolean)
                .join(" / ")}
              icon="Pencil"
              onPress={() => {
                R(r);
                J(i);
                go("role");
              }}
            />
          ))}
          {button(
            add,
            () => {
              R({ ...blankRole(), role: d.roles.length ? "" : occupation });
              J(-1);
              go("role");
            },
            false,
            d.roles.length >= 12,
          )}
          <Field
            label={t("Skills", "Maharatein")}
            placeholder={t(
              "Separate skills with commas",
              "Comma se alag karein",
            )}
            value={d.skills}
            onChangeText={(skills) => profile({ skills })}
            maxLength={600}
          />
          <Field
            label={t("Education", "Taleem")}
            value={d.education}
            maxLength={600}
            onChangeText={(education) => profile({ education })}
          />
          {!!education &&
            !d.education &&
            button(t("Use profile education", "Profile ki taleem lein"), () =>
              profile({ education }),
            )}
          <Copy kind="title">{labels.business}</Copy>
          <Row
            title={
              d.business?.name || t("Add business", "Karobar shamil karein")
            }
            detail={
              d.business
                ? labels.company
                : t("One per member", "Har fard ka aik karobar")
            }
            icon="Building2"
            onPress={() => {
              C(d.business || blankBusiness());
              go("company");
            }}
          />
          {!!d.business &&
            button(t("Remove business", "Karobar hatayein"), () =>
              go("remove"),
            )}
          {contactFields(d.contact, (contact) => profile({ contact }))}
          {draft.visibility !== "Private" && !activeProfile(d) && (
            <Copy accent>
              {t(
                "Add professional details before sharing.",
                "Share karne se pehle tafseel likhein.",
              )}
            </Copy>
          )}
          {button(
            t("Save profile", "Profile mehfooz karein"),
            () =>
              run(
                submission(draft),
                t(
                  "Professional profile saved.",
                  "Pesha war profile mehfooz ho gayi.",
                ),
              ),
            true,
            !validContact(d.contact) ||
              (draft.visibility !== "Private" && !activeProfile(d)),
          )}
        </>
      );
    }
    if (p === "role" && draft) {
      const roles = draft.details.roles;
      return (
        <>
          <Field
            label={t("Role", "Pesha")}
            value={role.role}
            onChangeText={(v) => R({ ...role, role: v })}
            maxLength={150}
          />
          {category("Profession", role.category, (category) =>
            R({ ...role, category }),
          )}
          <Field
            label={t("Employer", "Idara")}
            value={role.employer}
            onChangeText={(employer) => R({ ...role, employer })}
            maxLength={150}
          />
          <Field
            label={t("Experience", "Tajurba")}
            value={role.experience}
            onChangeText={(experience) => R({ ...role, experience })}
            maxLength={240}
          />
          <Field
            label={t("Professional link", "Pesha war link")}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://"
            value={role.link}
            onChangeText={(link) => R({ ...role, link })}
            maxLength={500}
          />
          {!validSite(role.link) && (
            <Copy accent>{t("Use an HTTPS link.", "HTTPS link dein.")}</Copy>
          )}
          {button(
            save,
            () => {
              profile({
                roles:
                  index === -1
                    ? [...roles, role]
                    : roles.map((r, n) => (n === index ? role : r)),
              });
              back();
            },
            true,
            !validSite(role.link) || !role.role.trim() || !role.category,
          )}
          {index >= 0 &&
            button(t("Remove occupation", "Pesha hatayein"), () => {
              profile({ roles: roles.filter((_, i) => i !== index) });
              back();
            })}
        </>
      );
    }
    if (p === "privacy" && draft)
      return (
        <>
          <Copy>
            {t(
              "Choose where your professional details and business appear. Your family profile privacy applies.",
              "Apne peshay aur karobar ki numayish chunein. Family profile ki privacy lagu hogi.",
            )}
          </Copy>
          <Row
            title={t("Private", "Makhfi")}
            detail={t("Save for yourself only", "Sirf apne liye")}
            chosen={draft.visibility === "Private"}
            onPress={() =>
              P({ ...draft, visibility: "Private", broader: false })
            }
          />
          <Row
            title={t("Profile only", "Sirf profile")}
            detail={t(
              "Stay out of directory search",
              "Directory ki talaash mein nahi",
            )}
            chosen={draft.visibility === "Profile"}
            onPress={() => P({ ...draft, visibility: "Profile" })}
          />
          <Row
            title={t("Join directory", "Directory mein shamil hon")}
            detail={t(
              "Include me in professional search",
              "Talaash mein meri profile dikhayein",
            )}
            chosen={draft.visibility === "Directory"}
            onPress={() => P({ ...draft, visibility: "Directory" })}
          />
          {draft.restricted && draft.visibility !== "Private" && (
            <Row
              title={t("Identity visibility", "Pehchan ki privacy")}
              chosen={draft.broader}
              detail={
                draft.broader
                  ? t("Entire professional network", "Poora pesha war network")
                  : t("Use my family privacy", "Meri family privacy")
              }
              onPress={() =>
                draft.broader ? P({ ...draft, broader: false }) : go("consent")
              }
            />
          )}
          <Copy kind="small">
            {t(
              "Save the profile to apply your choices. Published listings stay separate.",
              "Tabdeeli ke liye profile mehfooz karein. Shaya shuda ishtiharat alag rahenge.",
            )}
          </Copy>
          {button(t("Done", "Mukammal"), back, true)}
        </>
      );
    if (p === "consent" && draft)
      return (
        <>
          <Copy>
            {t(
              "Everyone in the professional network will be able to see your name, photo and shared work details, including on your listings. Your tree privacy stays the same.",
              "Pesha war network mein sab aap ka naam, tasveer aur kaam ki maloomat dekh sakenge. Shajray ki privacy nahi badlegi.",
            )}
          </Copy>
          {button(
            t("I consent", "Mujhe manzoor hai"),
            () => {
              P({ ...draft, broader: true });
              back();
            },
            true,
          )}
          {button(cancel, back)}
        </>
      );
    if (p === "company")
      return (
        <>
          <Copy kind="bold">{t("Owner", "Maalik") + " / " + me!.name}</Copy>
          <Field
            label={t("Business name", "Karobar ka naam")}
            maxLength={120}
            value={company.name}
            onChangeText={(name) => changeCompany({ name })}
          />
          {category("Business", company.category, (category) =>
            changeCompany({ category }),
          )}
          <Field
            label={t("Description", "Tafseel")}
            maxLength={1800}
            multiline
            value={company.description}
            onChangeText={(description) => changeCompany({ description })}
          />
          <Field
            label={t("Location", "Jagah")}
            maxLength={240}
            value={company.location}
            onChangeText={(location) => changeCompany({ location })}
          />
          {button(
            t("Contact and photos", "Rabita aur tasveerein"),
            () => go("photos"),
            true,
            !company.name.trim() || !company.category,
          )}
        </>
      );
    if (p === "photos")
      return (
        <>
          {contactFields(company.contact, (contact) =>
            changeCompany({ contact }),
          )}
          <Field
            label={t("Website", "Website")}
            placeholder="https://"
            keyboardType="url"
            autoCapitalize="none"
            maxLength={500}
            value={company.website}
            onChangeText={(website) => changeCompany({ website })}
          />
          {!validSite(company.website) && (
            <Copy accent>{t("Use an HTTPS link.", "HTTPS link dein.")}</Copy>
          )}
          <Copy kind="title">
            {t("Business photos", "Karobar ki tasveerein")}
          </Copy>
          <Copy kind="small">
            {t(
              "Up to four JPEG or PNG images, 2 MB per upload. Check personal details before sharing.",
              "Chaar tak JPEG ya PNG, aik baar mein 2 MB. Zaati maloomat check karein.",
            )}
          </Copy>
          {company.images.map((image, i) => (
            <View key={image.startsWith("data:") ? i : image} style={stack}>
              <Photo image={image} token={token} member={self} />
              {button(
                t("Remove photo", "Tasveer hatayein") + " " + (i + 1),
                () =>
                  changeCompany({
                    images: company.images.filter((_, n) => i !== n),
                  }),
              )}
            </View>
          ))}
          {button(
            t("Choose photos", "Tasveerein chunein"),
            pick,
            false,
            company.images.length >= 4,
          )}
          <Copy kind="small">
            {t(
              "Save your profile after adding the business.",
              "Karobar ke baad profile bhi mehfooz karein.",
            )}
          </Copy>
          {button(
            t("Save business", "Karobar mehfooz karein"),
            () => {
              profile({ business: company });
              nav((v) => v.slice(0, -2));
            },
            true,
            !validSite(company.website) || !validContact(company.contact),
          )}
        </>
      );
    if (p === "remove")
      return (
        <>
          <Copy>
            {t(
              "This business and its photos will be removed when you save the profile.",
              "Profile mehfooz karne par karobar aur tasveerein hat jayengi.",
            )}
          </Copy>
          {button(
            t("Remove", "Hata dein"),
            () => {
              profile({ business: null });
              back();
            },
            true,
          )}
          {button(cancel, back)}
        </>
      );
    if (p === "jobs" || p === "help") {
      const help = p === "help";
      const entries = listings.filter(
        (x) =>
          (x.kind === "Help") === help &&
          (!type || (type === "Mine" && x.mine) || x.kind === type) &&
          [x.title, x.location, x.description, name(x.category)]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
      );
      return (
        <>
          {button(
            help
              ? t("Post a request", "Darkhwast dein")
              : t("Post an opportunity", "Mauqa shaya karein"),
            () => compose(help ? "Help" : "Job"),
            true,
          )}
          <Field
            label={t("Search", "Talaash")}
            value={query}
            onChangeText={Q}
          />
          <View style={wrap}>
            {(help ? ["", "Mine"] : ["", "Job", "Internship", "Mine"]).map(
              (x) =>
                button(
                  !x
                    ? t("All", "Sab")
                    : x === "Mine"
                      ? t("Mine", "Meri")
                      : local(x),
                  () => H(x),
                  false,
                  false,
                  type === x,
                ),
            )}
          </View>
          {entries.map((x) => (
            <Row
              key={x.id}
              title={x.title}
              icon={
                x.kind === "Internship"
                  ? "GraduationCap"
                  : help
                    ? "UsersRound"
                    : "BriefcaseBusiness"
              }
              detail={[
                local(x.kind),
                name(x.category),
                x.location,
                x.mine ? local(x.state) : "",
              ]
                .filter(Boolean)
                .join(" / ")}
              onPress={() => post(x)}
            />
          ))}
          {!entries.length && (
            <Copy>
              {type || query
                ? empty
                : help
                  ? t("No help requests yet.", "Abhi koi darkhwast nahi.")
                  : t("No opportunities yet.", "Abhi koi mauqa nahi.")}
            </Copy>
          )}
          {refresh}
        </>
      );
    }
    if (p === "new")
      return (
        <>
          {ad.kind !== "Help" && (
            <View style={row}>
              {(["Job", "Internship"] as const).map((kind) =>
                button(
                  local(kind),
                  () => A({ ...ad, kind }),
                  false,
                  false,
                  kind === ad.kind,
                ),
              )}
            </View>
          )}
          <Field
            label={
              ad.kind === "Help" ? t("Topic", "Mozu") : t("Title", "Unwan")
            }
            maxLength={120}
            value={ad.title}
            onChangeText={(title) => A({ ...ad, title })}
          />
          {category("Profession", ad.category, (category) =>
            A({ ...ad, category }),
          )}
          <Field
            label={
              ad.kind === "Help"
                ? t("Request", "Darkhwast")
                : t("Description", "Tafseel")
            }
            maxLength={2000}
            value={ad.description}
            multiline
            onChangeText={(description) => A({ ...ad, description })}
          />
          <Field
            label={t("Location", "Jagah")}
            value={ad.location}
            maxLength={180}
            onChangeText={(location) => A({ ...ad, location })}
          />
          {contactFields(ad.contact, (contact) => A({ ...ad, contact }))}
          <Copy kind="small">
            {t(
              "Add at least one contact. Your listing follows your identity settings even if you are outside the directory.",
              "Kam az kam aik rabita dein. Directory se bahar bhi pehchan ki privacy lagu hogi.",
            )}
          </Copy>
          {button(
            listing
              ? t("Save changes", "Tabdeeli mehfooz karein")
              : t("Publish", "Shaya karein"),
            () =>
              run(
                {
                  op: listing ? "edit" : "create",
                  id: listing || data!.nonce,
                  version: item?.version || 0,
                  ad,
                },
                t("Listing published.", "Ishtihar shaya ho gaya."),
              ),
            true,
            !ad.title.trim() ||
              !ad.description.trim() ||
              !ad.category ||
              !validContact(ad.contact) ||
              !hasContact(ad.contact),
          )}
        </>
      );
    if (p === "post" && item)
      return (
        <>
          <Copy accent>{name(item.category) + " / " + local(item.state)}</Copy>
          <Copy kind="title">{item.title}</Copy>
          <Entry label={t("Posted by", "Shaya karne wala")} value={item.name} />
          <Entry label={t("Location", "Jagah")} value={item.location} />
          <Copy>{item.description}</Copy>
          {button(
            item.kind === "Help"
              ? t("Contact requester", "Darkhwast dene walay se rabita")
              : t("Contact poster", "Rabita karein"),
            () => contacts(item.contact),
            true,
          )}
          {item.mine && (
            <>
              {item.state !== "Closed" &&
                button(t("Edit listing", "Tafseel badlein"), () =>
                  compose(item.kind, item),
                )}
              {item.state === "Published" &&
                button(t("Close listing", "Isay band karein"), () =>
                  go("close"),
                )}
              {button(t("Delete listing", "Isay hatayein"), () => go("delete"))}
            </>
          )}
        </>
      );
    if ((p === "close" || p === "delete") && item)
      return (
        <>
          <Copy>{item.title}</Copy>
          <Copy>
            {p === "delete"
              ? t(
                  "This permanently deletes the listing.",
                  "Yeh hamesha ke liye hat jayega.",
                )
              : t(
                  "This listing will only be visible to you and administration.",
                  "Sirf aap aur intizamiya dekh sakenge.",
                )}
          </Copy>
          {button(
            t("Confirm", "Tasdeeq"),
            () =>
              run(
                { op: p, id: item.id, version: item.version },
                p === "delete"
                  ? t("Listing deleted.", "Hata diya gaya.")
                  : t("Listing closed.", "Band ho gaya."),
              ),
            true,
          )}
          {button(cancel, back)}
        </>
      );
    return (
      <Copy>
        {t("This record is no longer available.", "Yeh record dastiyab nahi.")}
      </Copy>
    );
  }
  return (
    <>
      {!page && message}
      <Card style={{ backgroundColor: colors.tint }}>
        <View style={row}>
          <Copy kind="title">
            {t("Find a professional", "Pesha war fard talaash karein")}
          </Copy>
          <Icon name="BriefcaseBusiness" color={colors.coral} size={25} />
        </View>
        <Copy>
          {people.length
            ? t(
                "Search family members by profession, skill or business.",
                "Peshay, maharat ya karobar se talaash karein.",
              )
            : t(
                "Be among the first to share your skills with the family.",
                "Khandan se apni maharatein share karein.",
              )}
        </Copy>
        {button(
          labels.find,
          () => {
            cleared();
            go("find");
          },
          true,
        )}
      </Card>
      <Row
        icon="BriefcaseBusiness"
        title={labels.jobs}
        detail={
          active.filter((p) => p.kind !== "Help").length +
          t(" open jobs and internships", " naukriyan aur internships")
        }
        onPress={() => {
          cleared();
          go("jobs");
        }}
      />
      <Row
        icon="UsersRound"
        title={labels.help}
        detail={t(
          "Ask for advice or find a specialist",
          "Mashwara lein ya mahir talaash karein",
        )}
        onPress={() => {
          cleared();
          go("help");
        }}
      />
      <Row
        icon="UserRound"
        title={labels.edit}
        detail={local(me.visibility)}
        onPress={() => {
          P(me);
          go("edit");
        }}
      />
      {refresh}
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
                accessibilityLabel={t("Network home", "Network ka safha")}
                disabled={busy}
                onPress={home}
              >
                <Copy accent>
                  {t("Professional network", "Pesha war rabtay")}
                </Copy>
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
              {!!page && <Copy kind="heading">{labels[page]}</Copy>}
              {message}
              {!!page && render(page)}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
