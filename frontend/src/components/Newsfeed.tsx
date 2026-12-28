import { useState, useEffect, useEffectEvent } from "react";
import {
  Modal,
  Image,
  AppState,
  ActivityIndicator,
  View,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Picker from "expo-image-picker";
import { request } from "@/lib/member";
import { device } from "@/lib/event-device";
import { useLanguage } from "@/i18n";
import { tokens, useTheme } from "@/theme";
import { Card, Action } from "./ui";
import Icon from "./Icon";
import { Copy, Field, Row } from "./MemberUI";
import {
  blankStory,
  reactions,
  summary,
  totalImages,
  validStory,
  validPoll,
  type Story,
  type Feed,
  type Post,
  type Change,
  type Reply,
  type Poll,
} from "../../../feed";
import { toggle, recipients } from "../../../events";

const line = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "space-between" as const,
  gap: tokens.space.sm,
};
const stack = { gap: tokens.space.md };
async function call(token: string, change: Change) {
  const feed = (await request({ op: "feed", change }, token)).feed;
  if (!feed) throw Error("offline");
  return feed;
}
export function NewsBanner({
  token,
  open,
}: {
  token: string;
  open: (id: string) => void;
}) {
  const [id, S] = useState(""),
    ur = useLanguage().language === "romanUrdu";
  useEffect(() => {
    let live = true;
    const read = () => {
      if (AppState.currentState !== "background")
        call(token, { op: "inbox" })
          .then((f) => {
            if (live) S(f.inbox.find((n) => !n.read)?.id || "");
          })
          .catch(() => {
            if (live) S("");
          });
    };
    read();
    const timer = setInterval(read, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [token]);
  return id ? (
    <Row
      icon="Megaphone"
      title={ur ? "Naya elaan" : "New announcement"}
      onPress={() => open(id)}
    />
  ) : null;
}
function Photo({
  token,
  id,
  image,
  large = false,
}: {
  token: string;
  id: string;
  image: string;
  large?: boolean;
}) {
  const { colors } = useTheme(),
    ur = useLanguage().language === "romanUrdu";
  const [ratio, setRatio] = useState(1.55);
  const [src, S] = useState(image.startsWith("data:") ? image : "");
  useEffect(() => {
    if (image.startsWith("data:")) return;
    let live = true;
    call(token, { op: "image", id, image })
      .then((d) => {
        if (live) S(d.image || "error");
      })
      .catch(() => {
        if (live) S("error");
      });
    return () => {
      live = false;
    };
  }, [token, id, image]);
  if (src === "error")
    return <Copy>{ur ? "Tasveer dastiyab nahi" : "Image unavailable"}</Copy>;
  return src ? (
    <Image
      accessibilityLabel={ur ? "Post ki tasveer" : "Post image"}
      source={{ uri: src }}
      onLoad={({ nativeEvent: { source } }) => {
        if (large && source?.width && source.height)
          setRatio(source.width / source.height);
      }}
      resizeMode={large ? "contain" : "cover"}
      style={{
        width: "100%",
        ...(large ? { aspectRatio: ratio, maxHeight: 620 } : { height: 172 }),
        borderRadius: tokens.radius.md,
        backgroundColor: colors.canvas,
      }}
    />
  ) : (
    <ActivityIndicator color={colors.coral} />
  );
}
type Page =
  | "detail"
  | "write"
  | "settings"
  | "identity"
  | "reveal"
  | "audience"
  | "branches"
  | "individuals"
  | "photos"
  | "poll"
  | "react"
  | "comments"
  | "comment"
  | "deleteComment"
  | "report"
  | "delete"
  | "close"
  | "alerts"
  | "preferences"
  | "results";
const words: Record<string, string> = {
  Pending: "Jaizay mein",
  Published: "Shaya ho gayi",
  Rejected: "Mustarad",
  President: "Sadar",
  Administration: "Intizamiya",
  Anonymous: "Gumnaam",
  Profile: "Profile ki privacy",
  Reveal: "Naam dikhayein",
  Like: "Pasand",
  "Family news": "Khandani khabrein",
  Education: "Taleem",
  Celebrations: "Khushiyan",
  Photos: "Tasveerein",
};
const when = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
export function Newsfeed({
  token,
  initial,
  expired,
  invitation,
}: {
  token: string;
  initial: string;
  expired: () => void;
  invitation: (key: string) => void;
}) {
  const { colors } = useTheme(),
    ur = useLanguage().language === "romanUrdu",
    t = (en: string, roman: string) => (ur ? roman : en),
    local = (s: string) => (ur ? words[s] || s : s);
  const [data, set] = useState<Feed>(),
    [tab, T] = useState(0),
    [pages, nav] = useState<Page[]>([]),
    [key, K] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [note, N] = useState(""),
    [story, D] = useState<Story>(blankStory),
    [comment, C] = useState<Reply>(),
    [body, Y] = useState(""),
    [query, Q] = useState(""),
    [poll, P] = useState<Poll>({ question: "", options: ["", ""] }),
    [limit, L] = useState(8);
  const page = pages.at(-1),
    post = data?.posts.find((p) => p.id === key),
    scope = { id: key, version: post?.version || 0 };
  const s = post?.draft || post?.live,
    locked = !!(post?.closed || post?.votes.some(Boolean));
  const labels: Record<Page, string> = {
    detail: t("Post", "Khabar"),
    write: key
      ? t("Edit post", "Post badlein")
      : t("Create a post", "Post banayein"),
    settings: t("Post settings", "Post ki settings"),
    identity: t("Author identity", "Aap ki pehchan"),
    reveal: t("Reveal your name?", "Apna naam dikhayein?"),
    audience: t("Who can see this?", "Kon dekh sakta hai?"),
    branches: t("Select branches", "Shaakhein chunein"),
    individuals: t("Select people", "Afraad chunein"),
    photos: t("Add images", "Tasveerein lagayein"),
    poll: t("Family poll", "Khandani poll"),
    react: t("React to this post", "Apna rad-e-amal dein"),
    comments: t("Comments", "Tabsaray"),
    comment: t("Edit comment", "Tabsara badlein"),
    deleteComment: t("Delete comment?", "Tabsara hatayein?"),
    report: t("Report content?", "Report karein?"),
    delete: t("Delete post?", "Post hatayein?"),
    close: t("Close poll?", "Poll band karein?"),
    alerts: t("Announcement alerts", "Elaanaat ki ittilaat"),
    preferences: t("Alert settings", "Ittilaat ki settings"),
    results: t("Poll results", "Poll ke nataij"),
  };
  const clear = () => {
    E("");
    N("");
    Q("");
  };
  const home = () => {
    clear();
    nav([]);
    K("");
    C(undefined);
    Y("");
  };
  const go = (p: Page) => {
    clear();
    nav((v) => [...v, p]);
  };
  const back = () => {
    clear();
    nav((v) => v.slice(0, -1));
  };
  const change = (patch: Partial<Story>) => D({ ...story, ...patch });
  const fail = (err: Error) => {
    if (err.message === "expired") {
      expired();
      return;
    }
    E(
      err.message === "conflict"
        ? t(
            "The post changed. Refresh and try again.",
            "Post badal gayi. Dobara refresh karein.",
          )
        : err.message === "unavailable"
          ? t(
              "This action is unavailable. Refresh to check access.",
              "Yeh kaam mumkin nahi. Refresh karein.",
            )
          : t(
              "Check the details and your connection, then try again.",
              "Tafseel aur internet check kar ke dobara koshish karein.",
            ),
    );
  };
  const start = useEffectEvent((f: Feed) => {
    set(f);
    if (initial) {
      const p = f.posts.find((x) => x.id === initial);
      if (p) choose(p);
      else
        E(t("This post is no longer available.", "Yeh post ab dastiyab nahi."));
    }
  });
  const initialError = useEffectEvent(fail);
  useEffect(() => {
    let live = true;
    call(token, { op: "read" })
      .then((d) => {
        if (live) void start(d);
      })
      .catch((err) => {
        if (live) initialError(err);
      });
    return () => {
      live = false;
    };
  }, [initial, token]);
  async function run(a: Change, success = "", next?: Page) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const f = await call(token, a);
      set(f);
      if (a.op === "create" || a.op === "edit") {
        T(1);
        home();
        L(8);
      }
      if (a.op === "delete") {
        home();
      }
      if (
        a.op === "report" ||
        a.op === "react" ||
        a.op === "editComment" ||
        a.op === "deleteComment" ||
        a.op === "close"
      )
        back();
      if (a.op === "comment" || a.op === "editComment") Y("");
      if (next) go(next);
      N(success);
    } catch (err) {
      if (a.op === "seen") {
        home();
        set(undefined);
      }
      fail(err as Error);
    } finally {
      B(false);
    }
  }
  function choose(p: Post) {
    K(p.id);
    Y("");
    C(undefined);
    go("detail");
    if (p.live) void run({ op: "seen", id: p.id, version: p.version });
  }
  function write(p?: Post) {
    K(p?.id || "");
    D(
      p?.draft ||
        p?.live ||
        blankStory(
          data?.categories.find((x) => x.active && x.name === "Family news")
            ?.id || data?.categories.find((x) => x.active)?.id,
        ),
    );
    go("write");
  }
  const button = (
    label: string,
    fn: () => void,
    primary = false,
    disabled = false,
    selected = false,
  ) => (
    <Action
      key={label}
      label={label}
      onPress={fn}
      disabled={busy || disabled}
      secondary={!primary}
      selected={selected}
    />
  );
  async function pick() {
    B(true);
    E("");
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: 4 - story.images.length,
        base64: true,
        quality: 0.8,
      });
      if (result.canceled) return;
      const images = story.images.concat(
        result.assets.map((asset) => {
          const b = asset.base64?.split(",").at(-1);
          if (!b || !/^\/9j\/|^iVBORw0KGgo/.test(b)) throw Error();
          return (
            "data:image/" +
            (b.startsWith("/") ? "jpeg" : "png") +
            ";base64," +
            b
          );
        }),
      );
      if (images.length > 4 || totalImages({ ...story, images }) > 2800000)
        throw Error();
      change({ images });
    } catch {
      E(
        t(
          "Choose up to four JPEG or PNG images, 2 MB in total.",
          "Chaar tak JPEG ya PNG tasveerein chunein. Kul size 2 MB tak ho.",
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
          ? t("Device alerts enabled.", "Device par ittilaat chalu hain.")
          : t("Device alerts off.", "Device par ittilaat band hain."),
      );
    } catch (e) {
      if ((e as Error).message === "expired") expired();
      else
        E(
          t(
            "Device alerts unavailable. Check permissions or use the in-app inbox.",
            "Device ki ijazat check karein ya app ka inbox dekhein.",
          ),
        );
    } finally {
      B(false);
    }
  }
  const message = (
    <>
      {!!error && <Copy accent>{error}</Copy>}
      {!!note && <Copy accent>{note}</Copy>}
      {busy && <ActivityIndicator color={colors.coral} />}
    </>
  );
  if (!data)
    return (
      <>
        {message}
        {error ? (
          button(t("Retry", "Dobara"), () => run({ op: "read" }))
        ) : (
          <Copy>{t("Loading posts…", "Posts aa rahi hain…")}</Copy>
        )}
      </>
    );
  const { people, categories, posts, inbox, alerts } = data;
  const count = recipients(story, people).length;
  const cat = (x: Story) =>
    local(
      categories.find((c) => c.id === x.category)?.name ||
        t("Announcement", "Elaan"),
    );
  const author = (p: Post) => (p.mine ? t("You", "Aap") : local(p.author));
  const reactionsText = (p: Post) =>
    reactions
      .filter((r) => p.reactions[r])
      .map((r) => local(r) + " " + p.reactions[r])
      .join("   ");
  const status = (p: Post) => local(p.review || "Published");
  const linked = (id: string, img: string, large = false) => (
    <Photo
      key={
        img.startsWith("data:") ? img.length + "-" + img.slice(100, 120) : img
      }
      token={token}
      id={id}
      image={img}
      large={large}
    />
  );
  const notePoll = t(
    "Choose one answer. You can change it until the author closes voting. Only totals are shown.",
    "Aik jawab chunein. Poll band honay tak badal sakte hain. Sirf kul tadaad dikhayi jayegi.",
  );
  const checkIdentity =
    story.identity === "Reveal"
      ? t("Name visible on this post", "Is post par naam nazar aayega")
      : local(story.identity);
  const info = t(
    "Review the text and images for personal details before sharing.",
    "Shaya karne se pehle zaati maloomat aur tasveerein check karein.",
  );
  function render(p: Page) {
    if (p === "write")
      return (
        <>
          <Copy kind="bold">{t("Category", "Qism")}</Copy>
          <View
            style={{ ...line, flexWrap: "wrap", justifyContent: "flex-start" }}
          >
            {categories
              .filter((c) => c.active)
              .map((c) => (
                <Action
                  key={c.id}
                  label={local(c.name)}
                  selected={c.id === story.category}
                  secondary
                  onPress={() => change({ category: c.id })}
                />
              ))}
          </View>
          <Field
            label={t("Message", "Paigham")}
            multiline
            maxLength={3000}
            placeholder={t(
              "Share an update with the family",
              "Khandan ke liye paigham likhein",
            )}
            value={story.message}
            onChangeText={(message) => change({ message })}
          />
          <Row
            icon="BookOpen"
            title={labels.photos}
            detail={story.images.length + "/4"}
            onPress={() => go("photos")}
          />
          <Row
            icon="UsersRound"
            title={story.poll ? labels.poll : t("Create poll", "Poll banayein")}
            detail={story.poll?.question}
            onPress={() => {
              P(story.poll || { question: "", options: ["", ""] });
              go("poll");
            }}
          />
          {button(
            labels.settings,
            () => go("settings"),
            true,
            !categories.some((c) => c.active && c.id === story.category) ||
              !(story.poll || story.message.trim() || story.images.length),
          )}
        </>
      );
    if (p === "photos")
      return (
        <>
          <Copy>{info}</Copy>
          <Copy kind="small">
            {t(
              "Up to four JPEG or PNG images, 2 MB in total.",
              "Chaar tak JPEG ya PNG, kul 2 MB.",
            )}
          </Copy>
          {story.images.map((img, i) => (
            <View key={i} style={stack}>
              {linked(key, img)}
              {button(t("Remove", "Hata dein") + " " + (i + 1), () =>
                change({ images: story.images.filter((_, n) => n !== i) }),
              )}
            </View>
          ))}
          {button(
            t("Choose images", "Tasveerein chunein"),
            pick,
            false,
            story.images.length >= 4,
          )}
          {button(t("Done", "Mukammal"), back, true)}
        </>
      );
    if (p === "poll")
      return (
        <>
          <Field
            label={t("Question", "Sawaal")}
            editable={!locked}
            maxLength={220}
            value={poll.question}
            onChangeText={(question) => P({ ...poll, question })}
          />
          {poll.options.map((v, i) => (
            <View key={i} style={stack}>
              <Field
                label={t("Option", "Jawab") + " " + (i + 1)}
                value={v}
                editable={!locked}
                maxLength={100}
                onChangeText={(text) =>
                  P({
                    ...poll,
                    options: poll.options.map((x, n) => (n === i ? text : x)),
                  })
                }
              />
              {!locked &&
                poll.options.length > 2 &&
                button(
                  t("Remove option", "Jawab hatayein") + " " + (i + 1),
                  () =>
                    P({
                      ...poll,
                      options: poll.options.filter((_, n) => n !== i),
                    }),
                )}
            </View>
          ))}
          {locked ? (
            <Copy>
              {t(
                "Options are locked once voting begins.",
                "Vote ke baad jawab tabdeel nahi ho sakte.",
              )}
            </Copy>
          ) : (
            <>
              {button(
                t("Add option", "Jawab shamil karein"),
                () => P({ ...poll, options: [...poll.options, ""] }),
                false,
                poll.options.length >= 8,
              )}
              {!!story.poll &&
                button(t("Remove poll", "Poll hatayein"), () => {
                  change({ poll: null });
                  back();
                })}
            </>
          )}
          {button(
            t("Done", "Mukammal"),
            () => {
              change({ poll });
              back();
            },
            true,
            !validPoll(poll),
          )}
        </>
      );
    if (p === "settings")
      return (
        <>
          <Row
            title={labels.identity}
            detail={checkIdentity}
            icon="LockKeyhole"
            onPress={() => go("identity")}
          />
          <Row
            title={labels.audience}
            detail={
              story.everyone
                ? t("Entire biradari", "Poori biradari")
                : count + t(" members", " afraad")
            }
            icon="UsersRound"
            onPress={() => go("audience")}
          />
          <Row
            title={t("Allow comments", "Tabsaray ki ijazat")}
            detail={
              story.comments
                ? t("On", "Chalu")
                : t(
                    "Comments disabled. Reactions stay on.",
                    "Tabsaray band hain. Rad-e-amal de sakte hain.",
                  )
            }
            chosen={story.comments}
            onPress={() => change({ comments: !story.comments })}
          />
          <Copy>
            {post?.live
              ? t("Changes appear immediately.", "Tabdeeli foran nazar aayegi.")
              : t(
                  "Administration reviews this post before it appears.",
                  "Post shaya honay se pehle intizamiya jaiza legi.",
                )}
          </Copy>
          <Copy kind="small">{info}</Copy>
          {button(
            post?.live
              ? t("Save changes", "Tabdeeli mehfooz karein")
              : t("Submit for review", "Jaizay ke liye bhejein"),
            () =>
              run(
                post
                  ? { op: "edit", ...scope, story }
                  : { op: "create", id: data!.nonce, story },
                post?.live
                  ? t("Post updated.", "Post tabdeel ho gayi.")
                  : t(
                      "Post submitted for review.",
                      "Post jaizay ke liye bhej di gayi.",
                    ),
              ),
            true,
            !validStory(story) || (!story.everyone && !count),
          )}
        </>
      );
    if (p === "identity")
      return (
        <>
          <Copy>
            {t(
              "Authorized administrators can identify anonymous authors.",
              "Majaz intizamiya gumnaam likhne walay ko pehchan sakti hai.",
            )}
          </Copy>
          <Row
            title={t("Use profile privacy", "Profile ki privacy")}
            chosen={story.identity === "Profile"}
            onPress={() => {
              change({ identity: "Profile" });
              back();
            }}
          />
          <Row
            title={local("Anonymous")}
            chosen={story.identity === "Anonymous"}
            onPress={() => {
              change({ identity: "Anonymous" });
              back();
            }}
          />
          <Row
            title={t("Reveal name for this post", "Is post par naam dikhayein")}
            chosen={story.identity === "Reveal"}
            onPress={() => go("reveal")}
          />
        </>
      );
    if (p === "reveal")
      return (
        <>
          <Copy>
            {t(
              "Your name will be visible to everyone who can see this post. Your profile privacy will stay the same.",
              "Is post ko dekhne walay aap ka naam dekh sakenge. Profile ki privacy nahi badlegi.",
            )}
          </Copy>
          {button(
            t("I consent", "Mujhe manzoor hai"),
            () => {
              change({ identity: "Reveal" });
              nav((v) => v.slice(0, -2));
            },
            true,
          )}
          {button(t("Cancel", "Mansookh"), back)}
        </>
      );
    if (p === "audience")
      return (
        <>
          <Row
            title={t("Entire biradari", "Poori biradari")}
            chosen={story.everyone}
            onPress={() => {
              change({ everyone: true, branches: [], individuals: [] });
              back();
            }}
          />
          <Row
            title={labels.branches}
            detail={String(story.branches.length)}
            onPress={() => go("branches")}
          />
          <Row
            title={labels.individuals}
            detail={String(story.individuals.length)}
            onPress={() => go("individuals")}
          />
          {button(t("Done", "Mukammal"), back, true, !story.everyone && !count)}
        </>
      );
    if (p === "branches" || p === "individuals")
      return (
        <>
          <Field
            label={t("Search", "Talaash")}
            value={query}
            onChangeText={Q}
          />
          {people
            .filter(
              (o) =>
                (p === "branches" ? o.branch : o.eligible) &&
                o.name.toLowerCase().includes(query.toLowerCase().trim()),
            )
            .map((o) => (
              <Row
                key={o.id}
                title={o.name}
                chosen={story[p].includes(o.id)}
                onPress={() =>
                  change({ everyone: false, [p]: toggle(story[p], o.id) })
                }
              />
            ))}
          {button(
            t("Done", "Mukammal") + " (" + story[p].length + ")",
            back,
            true,
          )}
        </>
      );

    if (p === "alerts")
      return (
        <>
          <Row
            title={labels.preferences}
            icon="Settings"
            onPress={() => go("preferences")}
          />
          {inbox.length ? (
            button(t("Mark all as read", "Sab parhi hui karein"), () =>
              run({ op: "mark" }),
            )
          ) : (
            <Copy>
              {t("No announcements here yet.", "Abhi koi elaan nahi.")}
            </Copy>
          )}
          {inbox.map((n) => {
            const x = posts.find((a) => a.id === n.id);
            return x?.live ? (
              <View key={x.id} style={stack}>
                <Row
                  title={summary(x.live).slice(0, 90)}
                  detail={
                    (x.unread
                      ? t("Unread", "An parha")
                      : t("Read", "Parha hua")) +
                    " / " +
                    when(n.created)
                  }
                  onPress={() => choose(x)}
                />
                {button(t("Delete alert", "Ittila hatayein"), () =>
                  run({ op: "dismiss", id: n.id }),
                )}
              </View>
            ) : null;
          })}
        </>
      );
    if (p === "preferences")
      return (
        <>
          <Row
            title={t("Official announcements", "Rasmi elaanaat")}
            chosen={alerts}
            detail={alerts ? t("On", "Chalu") : t("Off", "Band")}
            onPress={() => run({ op: "alerts", enabled: !alerts })}
          />
          <Copy>
            {t(
              "Device alerts are shared with events. Each category has a separate switch.",
              "Device ki ittilaat taqreebat ke liye bhi hain. Har qism alag band kar sakte hain.",
            )}
          </Copy>
          {button(
            t("Enable device alerts", "Device ki ittilaat chalu karein"),
            () => connect(true),
            true,
          )}
          {button(
            t("Turn off device alerts", "Device ki ittilaat band karein"),
            () => connect(false),
          )}
        </>
      );
    if (!post || !s)
      return <Copy>{t("Post unavailable.", "Post dastiyab nahi.")}</Copy>;
    const live = post.live;
    if (p === "delete")
      return (
        <>
          <Copy>
            {t(
              "This removes your post, photos, reactions, comments and votes.",
              "Aap ki post, tasveerein, tabsaray, rad-e-amal aur vote hat jayenge.",
            )}
          </Copy>
          {button(
            t("Delete", "Hatayein"),
            () =>
              run(
                { op: "delete", ...scope },
                t("Post deleted.", "Post hata di gayi."),
              ),
            true,
          )}
          {button(t("Cancel", "Mansookh"), back)}
        </>
      );
    if (p === "detail")
      return (
        <>
          <View style={line}>
            <Copy kind="bold">{author(post)}</Copy>
            <Copy kind="small">{when(post.created)}</Copy>
          </View>
          <Copy accent>
            {cat(s)}
            {post.mine ? " / " + status(post) : ""}
          </Copy>
          {post.mine && <Copy kind="small">{local(s.identity)}</Copy>}
          {!!s.message && <Copy>{s.message}</Copy>}
          {s.images.map((img) => linked(post.id, img, true))}
          {!!s.invitation && (
            <Row
              icon="CalendarDays"
              title={t("View invitation", "Dawat dekhein")}
              onPress={() => {
                home();
                invitation(s.invitation);
              }}
            />
          )}
          {s.poll && (
            <Card>
              <Copy kind="title">{s.poll.question}</Copy>
              {live && !post.closed ? (
                <Copy kind="small">{notePoll}</Copy>
              ) : (
                post.closed && <Copy>{t("Poll closed", "Poll band hai")}</Copy>
              )}
              {s.poll.options.map((opt, i) => (
                <Action
                  key={i}
                  label={opt}
                  secondary
                  disabled={busy || post.closed || !live}
                  selected={post.choice === i}
                  onPress={() =>
                    run(
                      { op: "vote", ...scope, choice: i },
                      t("Vote saved.", "Vote mehfooz ho gaya."),
                      "results",
                    )
                  }
                />
              ))}
              {live && button(labels.results, () => go("results"))}
              {live &&
                post.mine &&
                !post.closed &&
                button(t("Close poll", "Poll band karein"), () => go("close"))}
            </Card>
          )}
          {live && (
            <>
              {!!reactionsText(post) && (
                <Copy accent>{reactionsText(post)}</Copy>
              )}
              <View style={line}>
                {button(
                  post.reacted ? local(post.reacted) : t("React", "Rad-e-amal"),
                  () => go("react"),
                  false,
                  false,
                  !!post.reacted,
                )}
                {(s.comments || !!post.replies.length) &&
                  button(
                    labels.comments + " (" + post.replies.length + ")",
                    () => {
                      C(undefined);
                      go("comments");
                    },
                  )}
              </View>
              {!s.comments && (
                <Copy kind="small">
                  {t("Comments disabled", "Tabsaray band hain")}
                </Copy>
              )}
              {!post.mine &&
                button(t("Report post", "Post report karein"), () => {
                  C(undefined);
                  go("report");
                })}
            </>
          )}
          {post.mine && (
            <>
              {button(t("Edit post", "Post badlein"), () => write(post))}
              {button(t("Delete post", "Post hatayein"), () => go("delete"))}
            </>
          )}
        </>
      );
    if (p === "results" && s.poll) {
      const total = post.votes.reduce((n, x) => n + x, 0);
      return (
        <>
          <Copy kind="title">{s.poll.question}</Copy>
          <Copy>
            {total + t(" votes", " vote")}
            {post.closed ? t(" / Closed", " / Band") : ""}
          </Copy>
          {s.poll.options.map((v, i) => (
            <View key={i} style={{ gap: tokens.space.sm }}>
              <View style={line}>
                <Copy kind="bold" accent={post.choice === i}>
                  {v}
                </Copy>
                <Copy>{post.votes[i]}</Copy>
              </View>
              <View
                style={{
                  height: 10,
                  backgroundColor: colors.rule,
                  borderRadius: tokens.radius.md,
                }}
              >
                <View
                  style={{
                    width: (((post.votes[i] || 0) * 100) / (total || 1) +
                      "%") as `${number}%`,
                    height: 10,
                    backgroundColor: colors.coral,
                    borderRadius: tokens.radius.md,
                  }}
                />
              </View>
            </View>
          ))}
          {button(t("Back to post", "Post par wapas"), back, true)}
        </>
      );
    }
    if (p === "close")
      return (
        <>
          <Copy>
            {t(
              "Members will see final totals. Voting cannot reopen.",
              "Aakhri nataij dikhaye jayenge. Poll dobara nahi khul sakta.",
            )}
          </Copy>
          {button(
            t("Finish voting", "Voting khatam karein"),
            () => run({ op: "close", ...scope }),
            true,
          )}
        </>
      );
    if (p === "react")
      return (
        <>
          {reactions.map((r) =>
            button(
              local(r),
              () =>
                run(
                  { op: "react", ...scope, reaction: r },
                  t("Reaction added.", "Rad-e-amal shamil ho gaya."),
                ),
              false,
              false,
              post.reacted === r,
            ),
          )}
          {post.reacted &&
            button(t("Remove reaction", "Rad-e-amal hatayein"), () =>
              run({ op: "react", ...scope, reaction: null }),
            )}
        </>
      );
    if (p === "comments")
      return (
        <>
          {!post.replies.length && (
            <Copy>{t("No comments yet.", "Abhi koi tabsara nahi.")}</Copy>
          )}
          {post.replies.map((c) => (
            <Card key={c.id}>
              <View style={line}>
                <Copy kind="bold">
                  {c.mine ? t("You", "Aap") : local(c.author)}
                </Copy>
                <Copy kind="small">{when(c.created)}</Copy>
              </View>
              <Copy>{c.body}</Copy>
              {c.mine ? (
                <View style={line}>
                  {button(t("Edit", "Badlein"), () => {
                    C(c);
                    Y(c.body);
                    go("comment");
                  })}
                  {button(t("Delete", "Hatayein"), () => {
                    C(c);
                    go("deleteComment");
                  })}
                </View>
              ) : (
                button(t("Report comment", "Tabsara report karein"), () => {
                  C(c);
                  go("report");
                })
              )}
            </Card>
          ))}
          {s.comments ? (
            <>
              <Field
                label={t("Your comment", "Aap ka tabsara")}
                value={body}
                onChangeText={Y}
                multiline
                maxLength={1200}
              />
              {button(
                t("Post comment", "Tabsara bhejein"),
                () =>
                  run(
                    { op: "comment", ...scope, body },
                    t("Comment posted.", "Tabsara shaya ho gaya."),
                  ),
                true,
                !body.trim(),
              )}
            </>
          ) : (
            <Copy>{t("Comments disabled", "Tabsaray band hain")}</Copy>
          )}
        </>
      );
    if (p === "comment" && comment)
      return (
        <>
          <Field
            label={t("Comment", "Tabsara")}
            value={body}
            onChangeText={Y}
            multiline
            maxLength={1200}
          />
          {button(
            t("Save", "Mehfooz karein"),
            () =>
              run({
                op: "editComment",
                ...scope,
                comment: comment.id,
                revision: comment.version,
                body,
              }),
            true,
            !body.trim(),
          )}
        </>
      );
    if (p === "deleteComment" && comment)
      return (
        <>
          <Copy>{comment.body}</Copy>
          {button(
            t("Delete comment", "Tabsara hatayein"),
            () =>
              run({
                op: "deleteComment",
                ...scope,
                comment: comment.id,
                revision: comment.version,
              }),
            true,
          )}
          {button(t("Cancel", "Mansookh"), back)}
        </>
      );
    if (p === "report")
      return (
        <>
          <Copy>
            {t(
              "Administration will review this privately.",
              "Intizamiya khufia taur par jaiza legi.",
            )}
          </Copy>
          {button(
            t("Report", "Report karein"),
            () =>
              run(
                { op: "report", ...scope, target: comment?.id || key },
                t("Report received.", "Report mil gayi."),
              ),
            true,
          )}
          {button(t("Cancel", "Mansookh"), back)}
        </>
      );
  }
  const views = [
    t("Latest", "Nayi"),
    t("My posts", "Meri posts"),
    t("Announcements", "Elaanaat"),
    t("Polls", "Poll"),
  ];
  const items = posts.filter((x) =>
    tab === 1
      ? x.mine
      : !!x.live &&
        (tab === 0 || (tab === 2 && x.official) || (tab === 3 && x.live.poll)),
  );
  const unread = inbox.filter((x) => !x.read).length;
  return (
    <>
      {button(t("Create post", "Post banayein"), () => write(), true)}
      <Row
        title={labels.alerts}
        detail={unread + t(" unread", " an parhay")}
        icon="Bell"
        onPress={() => go("alerts")}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: tokens.space.sm }}
      >
        {views.map((x, i) =>
          button(
            x,
            () => {
              T(i);
              clear();
              L(8);
            },
            false,
            false,
            tab === i,
          ),
        )}
      </ScrollView>
      {!page && message}
      {items.slice(0, limit).map((p) => {
        const x = (tab === 1 ? p.draft || p.live : p.live)!;
        const caption = x.poll
          ? t("Family poll", "Khandani poll")
          : p.official
            ? t("Official announcement", "Rasmi elaan")
            : cat(x);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={summary(x).slice(0, 90)}
            key={p.id}
            onPress={() => choose(p)}
            disabled={busy}
          >
            <Card
              style={{
                padding: tokens.space.md,
                ...(p.pinned ? { backgroundColor: colors.tint } : {}),
              }}
            >
              <View style={line}>
                <Copy kind="bold" accent>
                  {(p.pinned ? t("Pinned / ", "Pin / ") : "") + caption}
                </Copy>
                <Icon
                  name={p.official ? "Megaphone" : "ChevronRight"}
                  color={colors.coral}
                  size={19}
                />
              </View>
              <View style={line}>
                <Copy kind="bold">{author(p)}</Copy>
                <Copy kind="small">
                  {tab === 1 ? status(p) : when(p.created)}
                </Copy>
              </View>
              {!!x.message && (
                <Copy>
                  {x.message.slice(0, 230)}
                  {x.message.length > 230 ? "…" : ""}
                </Copy>
              )}
              {!!x.images.length && linked(p.id, x.images[0])}
              {!!x.poll && <Copy kind="title">{x.poll.question}</Copy>}
              <View style={line}>
                <Copy kind="small">
                  {p.live
                    ? reactionsText(p) || t("Open post", "Post dekhein")
                    : t("View submission", "Post dekhein")}
                </Copy>
                {p.unread ? (
                  <Copy accent>{t("Unread", "An parha")}</Copy>
                ) : (
                  p.live && (
                    <Copy kind="small">
                      {x.comments
                        ? p.replies.length + t(" comments", " tabsaray")
                        : t("Comments off", "Tabsaray band")}
                    </Copy>
                  )
                )}
              </View>
            </Card>
          </Pressable>
        );
      })}
      {!items.length && (
        <Card>
          <Copy kind="title">
            {t("No posts here yet", "Abhi koi post nahi")}
          </Copy>
          <Copy>
            {t(
              "Family updates appear here after approval.",
              "Manzoori ke baad posts yahan nazar aayengi.",
            )}
          </Copy>
        </Card>
      )}
      {items.length > limit &&
        button(t("Show more", "Aur dekhein"), () => L(limit + 8))}
      {button(t("Refresh", "Taza karein"), () => run({ op: "read" }))}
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
            <View style={{ ...line, padding: tokens.space.md }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Go back", "Wapas")}
                disabled={busy}
                onPress={() => {
                  if (page === "comment") Y("");
                  back();
                }}
                style={{ padding: tokens.space.sm }}
              >
                <Icon name="ChevronLeft" color={colors.heading} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={home}
              >
                <Copy accent>{t("Family updates", "Khandani khabrein")}</Copy>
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
              {page && <Copy kind="heading">{labels[page]}</Copy>}
              {message}
              {page && render(page)}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
