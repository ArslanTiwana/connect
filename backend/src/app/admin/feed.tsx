"use client";
import { useState, useEffect } from "react";
import { Newspaper, Flag, Pin, Plus, RefreshCw, Search } from "lucide-react";
import { api, Modal, Title, readFile } from "./ui";
import {
  blankStory,
  summary,
  validStory,
  totalImages,
  type Feed,
  type Change,
  type Post,
  type Story,
  type Reply,
  type Category,
} from "../../../../feed";
import { recipients, toggle } from "../../../../events";

async function load(president: boolean, change: Change): Promise<Feed> {
  const action = { op: "feed", change };
  if (!president) return (await api(action)).feed;
  const response = await fetch("/api/v1/president", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  const d = await response.json();
  if (!response.ok) throw Error(d.error || "Unable to load announcements.");
  return d.feed;
}
function Picture({
  id,
  image,
  president,
}: {
  id: string;
  image: string;
  president: boolean;
}) {
  const [src, I] = useState(image.startsWith("data:") ? image : "");
  useEffect(() => {
    if (image.startsWith("data:")) return;
    let live = true;
    load(president, { op: "image", id, image })
      .then((r) => {
        if (live) I(r.image || "error");
      })
      .catch(() => {
        if (live) I("error");
      });
    return () => {
      live = false;
    };
  }, [id, image, president]);
  const display = image.startsWith("data:") ? image : src;
  return display && display !== "error" ? (
    <div
      role="img"
      aria-label="Post image"
      className="event-card"
      style={{ backgroundImage: "url(" + display + ")" }}
    />
  ) : (
    <small>{src ? "Image unavailable" : "Loading image…"}</small>
  );
}
type View =
  | "Pending"
  | "Published"
  | "Reports"
  | "Announcements"
  | "Categories"
  | "Rejected";
type Dialog =
  | "Review post"
  | "Review report"
  | "Post details"
  | "New announcement"
  | "Edit announcement"
  | "Add category"
  | "Edit category"
  | "Remove content?"
  | "Close poll?";
export function FeedDesk({ president = false }: { president?: boolean }) {
  const [data, set] = useState<Feed>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [note, N] = useState(""),
    [tab, T] = useState<View>(president ? "Announcements" : "Pending"),
    [search, Q] = useState(""),
    [panel, M] = useState<Dialog>(),
    [key, S] = useState(""),
    [target, R] = useState<Reply>(),
    [story, D] = useState<Story>(blankStory),
    [pin, P] = useState(false),
    [find, F] = useState(""),
    [cat, C] = useState<Category>({ id: "", name: "", active: true });
  useEffect(() => {
    let live = true;
    load(president, { op: "read" })
      .then((x) => {
        if (live) set(x);
      })
      .catch((err) => {
        if (live) E(err.message);
      });
    return () => {
      live = false;
    };
  }, [president]);
  function open(dialog?: Dialog, p?: Post, r?: Reply) {
    M(dialog);
    S(p?.id || "");
    R(r);
    F("");
    N("");
    E("");
  }
  const change = (v: Partial<Story>) => D({ ...story, ...v });
  const current = data?.posts.find((p) => p.id === key);
  const item = current?.draft || current?.live;
  const scope = { id: key, version: current?.version || 0 };
  const poll = story.poll;
  const locked = !!(current?.closed || current?.votes.some(Boolean));
  function compose(p?: Post, addPoll = false) {
    open(p ? "Edit announcement" : "New announcement", p);
    D(
      p?.live
        ? {
            ...p.live,
            invitation: data?.events.some((e) => e.id === p.live?.invitation)
              ? p.live.invitation
              : "",
          }
        : {
            ...blankStory(),
            poll: addPoll ? { question: "", options: ["", ""] } : null,
          },
    );
    P(p?.pinned || false);
  }
  async function run(a: Change, success = "", next = tab) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const r = await load(president, a);
      set(r);
      open();
      T(next);
      N(success);
      Q("");
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  const warn = error && (
    <p role="alert" className="danger">
      {error}
    </p>
  );
  const refresh = (
    <button disabled={busy} onClick={() => run({ op: "read" })}>
      <RefreshCw />
      Refresh
    </button>
  );
  if (!data)
    return (
      <div className="bar">
        <p>{error || "Loading announcements…"}</p>
        {refresh}
      </div>
    );
  const posts = data.posts,
    people = data.people,
    cats = data.categories;
  const category = (s: Story) =>
    cats.find((c) => c.id === s.category)?.name || "Announcement";
  const metrics = [
    [
      "Pending review",
      posts.filter((p) => p.review === "Pending").length,
      Newspaper,
    ],
    ["Open reports", posts.reduce((n, p) => n + p.reports.length, 0), Flag],
    ["Pinned", posts.filter((p) => p.pinned).length, Pin],
  ] as const;
  const tabs: View[] = [
    "Pending",
    "Published",
    "Reports",
    "Announcements",
    "Categories",
    "Rejected",
  ];
  const match = (v: string) =>
    v.toLowerCase().includes(search.trim().toLowerCase());
  const filtered = posts
    .filter((p) =>
      tab === "Reports"
        ? p.reports.length
        : tab === "Announcements"
          ? p.official
          : tab === "Published"
            ? !!p.live && !p.official
            : p.review === tab,
    )
    .filter((p) => {
      const s = p.draft || p.live!;
      return match(
        [
          p.author,
          p.authorRecord,
          s.message,
          s.poll?.question,
          ...(tab === "Reports" ? p.replies.map((c) => c.body) : []),
        ].join(" "),
      );
    });
  const categories = cats.filter((x) => match(x.name));
  const count = recipients(story, people).length;
  const preview =
    !!current &&
    !!item &&
    ["Review post", "Review report", "Post details"].includes(panel || "");
  const editor = panel === "New announcement" || panel === "Edit announcement";
  const head = (
    <>
      {" "}
      {refresh}
      {!president && (
        <button onClick={() => compose(undefined, true)}>Create poll</button>
      )}
      <button className="primary" onClick={() => compose()}>
        <Plus />
        New announcement
      </button>
    </>
  );
  const input = (name: "individuals" | "branches", label: string) => (
    <div className="stack tight">
      <strong>
        {label} ({story[name].length})
      </strong>
      <div className="event-options">
        {people
          .filter(
            (x) =>
              (name === "branches" ? x.branch : x.eligible) &&
              x.name.toLowerCase().includes(find.toLowerCase()),
          )
          .map((x) => (
            <label className="check" key={x.id}>
              <input
                type="checkbox"
                checked={story[name].includes(x.id)}
                onChange={() => change({ [name]: toggle(story[name], x.id) })}
              />
              {x.name}
            </label>
          ))}
      </div>
    </div>
  );
  async function upload(files: File[]) {
    if (!files.length) return;
    B(true);
    E("");
    try {
      if (
        files.length + story.images.length > 4 ||
        files.reduce((sum, f) => sum + f.size, 0) > 2097152
      )
        throw Error();
      const images = [
        ...story.images,
        ...(await Promise.all(files.map((f) => readFile(f)))),
      ];
      if (totalImages({ ...story, images }) > 2800000) throw Error();
      change({ images });
    } catch {
      E("Choose up to four JPEG or PNG images, 2 MB in total.");
    } finally {
      B(false);
    }
  }
  return (
    <section className="wf campaign-desk event-desk feed-desk">
      {president ? (
        <div className="bar">
          <h2>Official announcements</h2>
          <div className="row">{head}</div>
        </div>
      ) : (
        <>
          <Title title="Newsfeed">{head}</Title>
          <div className="wf-metrics">
            {metrics.map(([title, n, Icon]) => (
              <div className="panel stack tight" key={title}>
                <span className="bar">
                  <small>{title}</small>
                  <Icon size={19} />
                </span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <div className="tabs row">
            {tabs.map((x) => (
              <button
                key={x}
                aria-current={x === tab}
                onClick={() => {
                  open();
                  T(x);
                  Q("");
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      {!panel && warn}
      {note && <p role="status">{note}</p>}
      <section className="table">
        <div className="filters bar">
          <h2>
            {tab === "Pending"
              ? "Pending review"
              : tab === "Reports"
                ? "Member reports"
                : tab}
          </h2>
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Search newsfeed"
              value={search}
              placeholder={
                tab === "Categories" ? "Search categories" : "Search posts"
              }
              onChange={(e) => Q(e.target.value)}
            />
          </div>
          {tab === "Categories" && (
            <button
              className="primary"
              onClick={() => {
                C({ id: "", active: true, name: "" });
                open("Add category");
              }}
            >
              Add category
            </button>
          )}
        </div>
        <div className="wf-grid">
          <table>
            <thead>
              <tr>
                {(tab === "Categories"
                  ? ["Category", "Status", "Actions"]
                  : [
                      "Post",
                      "Author",
                      "Audience",
                      tab === "Reports" ? "Reports" : "Status",
                      "Actions",
                    ]
                ).map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tab === "Categories"
                ? categories.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.name}</strong>
                      </td>
                      <td data-field="Status">
                        {c.active ? "Active" : "Inactive"}
                      </td>
                      <td>
                        <button
                          onClick={() => {
                            C(c);
                            open("Edit category");
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                : filtered.map((p) => {
                    const s = p.draft || p.live!;
                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{summary(s).slice(0, 88)}</strong>
                          <small>
                            {s.poll ? "Poll" : category(s)} /{" "}
                            {new Date(p.created).toLocaleDateString("en-GB")}
                          </small>
                        </td>
                        <td data-field="Author">
                          {p.author}
                          {s.identity === "Anonymous" && (
                            <small>{p.authorRecord}</small>
                          )}
                        </td>
                        <td data-field="Audience">
                          {s.everyone ? "Entire biradari" : "Selected members"}
                        </td>
                        <td data-field="Status">
                          <span className="wf-state" data-state={p.review}>
                            {tab === "Reports"
                              ? p.reports.length
                              : p.pinned
                                ? "Pinned"
                                : p.review}
                          </span>
                        </td>
                        <td>
                          <div className="row">
                            <button
                              onClick={() =>
                                open(
                                  tab === "Pending"
                                    ? "Review post"
                                    : tab === "Reports"
                                      ? "Review report"
                                      : "Post details",
                                  p,
                                )
                              }
                            >
                              {tab === "Pending" || tab === "Reports"
                                ? "Review"
                                : "View"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
        {!(tab === "Categories" ? categories : filtered).length && (
          <div className="wf-empty">
            {search
              ? "No matches."
              : tab === "Pending"
                ? "No posts awaiting review."
                : tab === "Reports"
                  ? "No open reports."
                  : "Nothing here yet."}
          </div>
        )}
      </section>
      {panel && (
        <Modal
          title={panel}
          close={() => {
            if (!busy) open();
          }}
        >
          <div className="stack">
            {panel.includes("category") && (
              <>
                <label>
                  Category name
                  <input
                    maxLength={60}
                    value={cat.name}
                    onChange={(e) => C({ ...cat, name: e.target.value })}
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={cat.active}
                    onChange={() => C({ ...cat, active: !cat.active })}
                  />
                  Available for new posts
                </label>
                <button
                  className="primary"
                  disabled={busy || !cat.name.trim()}
                  onClick={() =>
                    run(
                      {
                        op: "category",
                        id: cat.id || undefined,
                        name: cat.name,
                        active: cat.active,
                      },
                      "Category saved.",
                    )
                  }
                >
                  Save category
                </button>
              </>
            )}
            {editor && (
              <>
                <label>
                  Message
                  <textarea
                    maxLength={3000}
                    value={story.message}
                    placeholder="Share an update with the family"
                    onChange={(e) => change({ message: e.target.value })}
                  />
                </label>
                <label>
                  Images (optional)
                  <input
                    type="file"
                    disabled={busy}
                    multiple
                    accept="image/jpeg,image/png"
                    onChange={(e) => {
                      void upload(Array.from(e.target.files || []));
                      e.target.value = "";
                    }}
                  />
                </label>
                <small>
                  Up to four images, 2 MB in total. Check names and photos
                  before publishing.
                </small>
                {story.images.map((image, i) => (
                  <div className="stack tight" key={i + "-" + image.length}>
                    <Picture id={key} image={image} president={president} />
                    <button
                      onClick={() =>
                        change({
                          images: story.images.filter((_, n) => n !== i),
                        })
                      }
                    >
                      Remove image
                    </button>
                  </div>
                ))}
                {!poll ? (
                  !president && (
                    <button
                      onClick={() =>
                        change({ poll: { question: "", options: ["", ""] } })
                      }
                    >
                      Add poll
                    </button>
                  )
                ) : (
                  <>
                    <label>
                      Question
                      <input
                        disabled={locked}
                        value={poll.question}
                        maxLength={220}
                        onChange={(e) =>
                          change({
                            poll: { ...poll, question: e.target.value },
                          })
                        }
                      />
                    </label>
                    {poll.options.map((v, i) => (
                      <div className="bar" key={i}>
                        <label>
                          Option {i + 1}
                          <input
                            disabled={locked}
                            value={v}
                            maxLength={100}
                            onChange={(e) =>
                              change({
                                poll: {
                                  ...poll,
                                  options: poll.options.map((x, n) =>
                                    n === i ? e.target.value : x,
                                  ),
                                },
                              })
                            }
                          />
                        </label>
                        {!locked && poll.options.length > 2 && (
                          <button
                            onClick={() =>
                              change({
                                poll: {
                                  ...poll,
                                  options: poll.options.filter(
                                    (_, n) => n !== i,
                                  ),
                                },
                              })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {locked ? (
                      <small>Poll options are locked.</small>
                    ) : (
                      <div className="row">
                        <button
                          disabled={poll.options.length >= 8}
                          onClick={() =>
                            change({
                              poll: { ...poll, options: [...poll.options, ""] },
                            })
                          }
                        >
                          Add option
                        </button>
                        <button onClick={() => change({ poll: null })}>
                          Remove poll
                        </button>
                      </div>
                    )}
                  </>
                )}
                {!!data.events.length && (
                  <label>
                    Invitation (optional)
                    <select
                      value={story.invitation}
                      onChange={(e) => change({ invitation: e.target.value })}
                    >
                      <option value="">None</option>
                      {data.events.map((e) => (
                        <option value={e.id} key={e.id}>
                          {e.title}
                        </option>
                      ))}
                    </select>
                    <small>Only invited members can open the event.</small>
                  </label>
                )}
                <label>
                  Audience
                  <select
                    value={story.everyone ? "all" : "some"}
                    onChange={(e) =>
                      change({
                        everyone: e.target.value === "all",
                        individuals: [],
                        branches: [],
                      })
                    }
                  >
                    <option value="all">Entire biradari</option>
                    <option value="some">Selected members</option>
                  </select>
                </label>
                {!story.everyone && (
                  <>
                    <input
                      aria-label="Find people"
                      placeholder="Search people and branches"
                      value={find}
                      onChange={(e) => F(e.target.value)}
                    />
                    {input("branches", "Branches")}
                    {input("individuals", "Members")}
                  </>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={story.comments}
                    onChange={() => change({ comments: !story.comments })}
                  />
                  Allow comments
                </label>
                {!current && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={pin}
                      onChange={() => P(!pin)}
                    />
                    Pin to top of feed
                  </label>
                )}
                <small>
                  {count} active members.{" "}
                  {current
                    ? "Changes appear immediately."
                    : "Members with announcement alerts enabled will be notified."}
                </small>
                <button
                  className="primary"
                  disabled={
                    busy || !validStory(story) || (!story.everyone && !count)
                  }
                  onClick={() =>
                    run(
                      current
                        ? { op: "edit", ...scope, story }
                        : { op: "create", id: data.nonce, story, pin },
                      current ? "Changes saved." : "Announcement published.",
                      "Announcements",
                    )
                  }
                >
                  {current
                    ? "Save changes"
                    : pin
                      ? "Publish pinned"
                      : "Publish announcement"}
                </button>
              </>
            )}
            {preview && current && item && (
              <>
                <div className="bar">
                  <strong>{current.author}</strong>
                  <span className="pill">{category(item)}</span>
                </div>
                {current.authorRecord && (
                  <small>
                    Member record • {current.authorRecord}. Author setting •{" "}
                    {item.identity}
                  </small>
                )}
                <p className="news-copy">{item.message}</p>
                {item.images.map((id) => (
                  <Picture id={key} key={id} image={id} president={president} />
                ))}
                {item.poll && (
                  <div className="stack tight">
                    <h3>{item.poll.question}</h3>
                    {item.poll.options.map((opt, i) => (
                      <div className="bar" key={i}>
                        <span>{opt}</span>
                        {current.live && (
                          <strong>{current.votes[i]} votes</strong>
                        )}
                      </div>
                    ))}
                    {current.live &&
                      (current.closed ? (
                        <small>Poll closed</small>
                      ) : (
                        current.mine && (
                          <button onClick={() => open("Close poll?", current)}>
                            Close poll
                          </button>
                        )
                      ))}
                  </div>
                )}
                <strong>Audience</strong>
                {item.everyone ? (
                  <p>Entire biradari</p>
                ) : (
                  <>
                    {!!item.branches.length && (
                      <p>
                        Branches •{" "}
                        {item.branches
                          .map(
                            (v) =>
                              people.find((x) => x.id === v)?.name ||
                              "Unavailable",
                          )
                          .join(", ")}
                      </p>
                    )}
                    {!!item.individuals.length && (
                      <p>
                        Members •{" "}
                        {item.individuals
                          .map(
                            (v) =>
                              people.find((x) => x.id === v)?.name ||
                              "Unavailable",
                          )
                          .join(", ")}
                      </p>
                    )}
                  </>
                )}
                <small>Comments {item.comments ? "enabled" : "disabled"}</small>
                {current.review === "Pending" && (
                  <div className="row">
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        run({ op: "approve", ...scope }, "Post approved.")
                      }
                    >
                      Approve
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run({ op: "reject", ...scope }, "Post rejected.")
                      }
                    >
                      Reject
                    </button>
                  </div>
                )}
                {current.official && (
                  <div className="row">
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(
                          { op: "pin", ...scope, pin: !current.pinned },
                          current.pinned
                            ? "Announcement unpinned."
                            : "Announcement pinned.",
                        )
                      }
                    >
                      {current.pinned ? "Unpin" : "Pin announcement"}
                    </button>
                    {current.mine && (
                      <button onClick={() => compose(current)}>
                        Edit announcement
                      </button>
                    )}
                  </div>
                )}
                {current.live && (
                  <>
                    <h3>Reactions</h3>
                    <div className="row">
                      {Object.entries(current.reactions).map(([r, n]) => (
                        <small key={r}>
                          {r} {n}
                        </small>
                      ))}
                    </div>
                  </>
                )}
                {current.reports.map((r) => (
                  <div className="stack tight" key={r.id}>
                    <strong className="danger">
                      {r.target === key ? "Reported post" : "Reported comment"}
                    </strong>
                    {r.target !== key && (
                      <p className="news-copy">
                        {current.replies.find((x) => x.id === r.target)?.body}
                      </p>
                    )}
                    <div className="row">
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(
                            { op: "dismissReport", ...scope, report: r.id },
                            "Report dismissed.",
                          )
                        }
                      >
                        Dismiss report
                      </button>
                      {r.target !== key && (
                        <button
                          onClick={() =>
                            open(
                              "Remove content?",
                              current,
                              current.replies.find((x) => x.id === r.target),
                            )
                          }
                        >
                          Remove reported comment
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {!!current.replies.length && (
                  <h3>Comments ({current.replies.length})</h3>
                )}
                {current.replies.map((c) => (
                  <div className="stack tight" key={c.id}>
                    <strong>{c.author}</strong>
                    <p className="news-copy">{c.body}</p>
                    {!president && (
                      <button
                        onClick={() => open("Remove content?", current, c)}
                      >
                        Remove comment
                      </button>
                    )}
                  </div>
                ))}
                {current.review !== "Pending" && (
                  <button
                    className="danger"
                    onClick={() => open("Remove content?", current)}
                  >
                    {current.mine ? "Delete announcement" : "Remove post"}
                  </button>
                )}
              </>
            )}
            {panel === "Remove content?" && (
              <>
                <p>
                  {target
                    ? "This comment will be removed."
                    : "This post, its images, votes, comments and reactions will be removed."}
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(
                      target
                        ? {
                            op: "deleteComment",
                            ...scope,
                            comment: target.id,
                            revision: target.version,
                          }
                        : { op: "delete", ...scope },
                      "Content removed.",
                    )
                  }
                >
                  Confirm removal
                </button>
              </>
            )}
            {panel === "Close poll?" && (
              <>
                <p>
                  Members can see the final totals. No further changes will be
                  allowed.
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => run({ op: "close", ...scope }, "Poll closed.")}
                >
                  Finish voting
                </button>
              </>
            )}
            {warn}
          </div>
        </Modal>
      )}
    </section>
  );
}
