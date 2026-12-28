"use client";
import { useState, useEffect } from "react";
import {
  CalendarDays,
  CalendarCheck,
  Plus,
  Search,
  MapPin,
  UsersRound,
  RefreshCw,
  BellRing,
} from "lucide-react";
import { Title, Modal, api, readFile } from "./ui";
import {
  categories,
  blankEvent,
  blankSlot,
  editDraft,
  recipients,
  validSlot,
  toggle,
  status,
  slotDate,
  slotTime,
  start,
  nextSlot,
  responses,
  type Invitation,
  type CalendarData,
  type EventAction,
  type Draft,
  type FunctionSlot,
} from "../../../../events";

type Panel =
  | "Official invitation"
  | "Event audience"
  | "Invitation"
  | "Guest responses"
  | "Cancel invitation?"
  | "Invitation card";
const tabs = ["Upcoming", "Past", "Cancelled"] as const;
const load = async (change: EventAction): Promise<CalendarData> =>
  (await api({ op: "events", change })).calendar;
export function EventDesk({ exportAllowed }: { exportAllowed: boolean }) {
  const [data, set] = useState<CalendarData>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [tab, T] = useState<(typeof tabs)[number]>("Upcoming"),
    [q, Q] = useState(""),
    [panel, M] = useState<Panel>(),
    [key, S] = useState(""),
    [draft, D] = useState<Draft>(blankEvent),
    [image, I] = useState<string>(),
    [query, F] = useState(""),
    [filter, R] = useState(""),
    [print, P] = useState<string[][]>();
  useEffect(() => {
    let live = true;
    load({ op: "read" })
      .then((d) => {
        if (live) set(d);
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, []);
  function open(p?: Panel, event?: Invitation) {
    if (event) S(event.id);
    M(p);
    F("");
    R("");
    E("");
    N("");
  }
  function edit(event?: Invitation, urgent = false) {
    S(event?.id || "");
    I(undefined);
    D(
      event
        ? editDraft(event)
        : {
            ...blankEvent(),
            category: urgent ? "Janazah" : "Gathering",
            functions: [{ ...blankSlot(), name: urgent ? "Janazah" : "" }],
          },
    );
    open("Official invitation");
  }
  const change = (patch: Partial<Draft>) => D({ ...draft, ...patch });
  const slot = (i: number, patch: Partial<FunctionSlot>) =>
    change({
      functions: draft.functions.map((f, n) =>
        n === i ? { ...f, ...patch } : f,
      ),
    });
  const e = data?.events.find((x) => x.id === key);
  async function run(a: EventAction) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const d = await load(a);
      if (a.op === "image") {
        I(d.image);
        open("Invitation card");
        return;
      }
      set(d);
      open();
      if (a.op !== "read") {
        T(a.op === "cancel" ? "Cancelled" : "Upcoming");
        Q("");
        N(
          a.op === "create"
            ? "Invitation published."
            : a.op === "cancel"
              ? "Invitation cancelled."
              : "Invitation updated.",
        );
      }
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
    }
  }
  async function attendance(format: string) {
    if (!e || busy) return;
    B(true);
    try {
      const out = await api({ op: "events", id: e.id, format });
      if (out.rows) {
        M(undefined);
        P(out.rows);
      }
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
    }
  }
  if (print)
    return (
      <section className="printout">
        <div className="bar">
          <button
            onClick={() => {
              P(undefined);
              open("Guest responses");
            }}
          >
            Back
          </button>
          <button onClick={() => window.print()}>Print or save PDF</button>
        </div>
        <h1>Event attendance</h1>
        <table>
          <tbody>
            {print.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  const refresh = (
    <button onClick={() => run({ op: "read" })} disabled={busy}>
      <RefreshCw /> Refresh
    </button>
  );
  if (!data)
    return (
      <>
        <Title title="Events">{refresh}</Title>
        <p>{error || "Loading invitations…"}</p>
      </>
    );
  const all = data.events;
  const entries = all
    .filter(
      (x) =>
        status(x) === tab &&
        [x.title, x.organizer, x.category]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (tab === "Past" ? -1 : 1) * (start(nextSlot(a)) - start(nextSlot(b))),
    );
  const active = all.filter((x) => status(x) === "Upcoming");
  const official = active.filter((x) => x.official);
  const metrics = [
    ["Upcoming events", active.length, CalendarDays],
    ["Official invitations", official.length, CalendarCheck],
    [
      "Awaiting RSVP",
      active.reduce(
        (n, x) => n + (x.guests || []).filter((g) => !g.response).length,
        0,
      ),
      UsersRound,
    ],
  ] as const;
  const count = recipients(draft, data.people).length;
  const scope = { id: key, version: e?.version || 0 };
  const guests = e?.guests || [];
  const message = error && (
    <p className="danger" role="alert">
      {error}
    </p>
  );
  return (
    <section className="wf campaign-desk event-desk">
      <Title title="Events">
        {refresh}
        <button onClick={() => edit(undefined, true)}>
          <BellRing />
          Urgent Janazah
        </button>
        <button className="primary" onClick={() => edit()}>
          <Plus />
          Create official event
        </button>
      </Title>
      <div className="wf-metrics">
        {metrics.map(([label, count, Icon]) => (
          <div key={label} className="panel stack tight">
            <span className="bar">
              <small>{label}</small>
              <Icon size={19} />
            </span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
      <div className="tabs row">
        {tabs.map((t) => (
          <button
            key={t}
            aria-current={t === tab}
            onClick={() => {
              T(t);
              Q("");
              N("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {!panel && message}
      {notice && <p role="status">{notice}</p>}
      <section className="table">
        <div className="filters bar">
          <h2>{tab} events</h2>
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Search events"
              placeholder="Search event or organizer"
              value={q}
              onChange={(a) => Q(a.target.value)}
            />
          </div>
        </div>
        <div className="wf-grid">
          <table>
            <thead>
              <tr>
                {[
                  "Event",
                  "Date and time · PKT",
                  "Organizer",
                  "RSVPs",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((x) => {
                const f = nextSlot(x);
                return (
                  <tr key={x.id}>
                    <td>
                      <strong>{x.title}</strong>
                      <small>
                        {x.official ? "Official" : "Personal"} ·{" "}
                        {x.category === "Janazah"
                          ? "Priority Janazah"
                          : x.category}
                      </small>
                    </td>
                    <td data-field="Schedule">
                      <span>
                        {slotDate(f)}
                        <small>
                          {slotTime(f)} · {x.functions.length}{" "}
                          {x.functions.length === 1 ? "function" : "functions"}
                        </small>
                      </span>
                    </td>
                    <td data-field="Organizer">{x.organizer}</td>
                    <td data-field="Responded">
                      {x.guests?.filter((g) => g.response).length} /{" "}
                      {x.guests?.length}
                    </td>
                    <td>
                      <div className="row">
                        <button onClick={() => open("Invitation", x)}>
                          View
                        </button>
                        <button onClick={() => open("Guest responses", x)}>
                          Attendance
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!entries.length && (
          <p className="wf-empty">
            {q ? "No matching events." : "No " + tab.toLowerCase() + " events."}
          </p>
        )}
      </section>
      {panel && (
        <Modal
          key={panel}
          title={panel}
          close={() => {
            if (!busy) open();
          }}
        >
          {panel === "Official invitation" ? (
            <form
              className="stack"
              onSubmit={(a) => {
                a.preventDefault();
                if (!draft.title.trim() || !draft.functions.every(validSlot))
                  return E(
                    "Check all functions. Use a valid Google Maps or Apple Maps link.",
                  );
                open("Event audience");
              }}
            >
              <label>
                Event name
                <input
                  required
                  maxLength={110}
                  value={draft.title}
                  onChange={(a) => change({ title: a.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(a) =>
                    change({ category: a.target.value as Draft["category"] })
                  }
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Description (optional)
                <textarea
                  maxLength={2000}
                  value={draft.description}
                  onChange={(a) => change({ description: a.target.value })}
                />
              </label>
              {draft.functions.map((f, i) => (
                <div className="relation" key={i}>
                  <div className="bar">
                    <h3>Function {i + 1}</h3>
                    {draft.functions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          change({
                            functions: draft.functions.filter(
                              (_, n) => n !== i,
                            ),
                          })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <label>
                    Function name
                    <input
                      required
                      maxLength={90}
                      value={f.name}
                      onChange={(a) => slot(i, { name: a.target.value })}
                    />
                  </label>
                  <div className="fields">
                    <label>
                      Date
                      <input
                        required
                        type="date"
                        value={f.day}
                        onChange={(a) => slot(i, { day: a.target.value })}
                      />
                    </label>
                    <label>
                      Time (PKT)
                      <input
                        required
                        type="time"
                        value={f.time}
                        onChange={(a) => slot(i, { time: a.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Venue
                    <input
                      required
                      maxLength={240}
                      value={f.venue}
                      onChange={(a) => slot(i, { venue: a.target.value })}
                    />
                  </label>
                  <label>
                    Map link (optional)
                    <input
                      type="url"
                      maxLength={1200}
                      placeholder="Google Maps or Apple Maps"
                      value={f.map}
                      onChange={(a) => slot(i, { map: a.target.value })}
                    />
                  </label>
                </div>
              ))}
              {draft.functions.length < 20 && (
                <button
                  type="button"
                  onClick={() =>
                    change({ functions: [...draft.functions, blankSlot()] })
                  }
                >
                  <Plus />
                  Add another function
                </button>
              )}
              <label>
                Invitation image (optional)
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={async (a) => {
                    const file = a.target.files?.[0];
                    if (!file) return;
                    B(true);
                    E("");
                    try {
                      I(await readFile(file));
                    } catch (err) {
                      E((err as Error).message);
                    } finally {
                      B(false);
                    }
                  }}
                />
              </label>
              <small>
                JPEG or PNG, up to 2 MB. Only include details suitable for every
                guest.
              </small>
              {(image ?? e?.hasImage) ? (
                <button type="button" onClick={() => I("")}>
                  Remove image
                </button>
              ) : null}
              <button className="primary" disabled={busy}>
                Choose audience
              </button>
            </form>
          ) : panel === "Event audience" ? (
            <div className="stack">
              <strong>{draft.title}</strong>
              <p>Only active accounts receive invitations.</p>
              <div className="row">
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    aria-pressed={v === draft.everyone}
                    className={v === draft.everyone ? "primary" : ""}
                    onClick={() =>
                      change({ everyone: v, individuals: [], branches: [] })
                    }
                  >
                    {v ? "Entire biradari" : "Selected guests"}
                  </button>
                ))}
              </div>
              {!draft.everyone && (
                <>
                  <input
                    type="search"
                    placeholder="Search by name"
                    value={query}
                    onChange={(a) => F(a.target.value)}
                  />
                  {(["branches", "individuals"] as const).map((k) => (
                    <div key={k} className="stack tight">
                      <strong>
                        {k === "branches" ? "Branches" : "Individuals"}
                      </strong>
                      <div className="event-options">
                        {data.people
                          .filter(
                            (p) =>
                              (k === "branches" ? p.branch : p.eligible) &&
                              p.name
                                .toLowerCase()
                                .includes(query.toLowerCase()),
                          )
                          .map((p) => (
                            <label className="check" key={p.id}>
                              <input
                                type="checkbox"
                                checked={draft[k].includes(p.id)}
                                onChange={() =>
                                  change({ [k]: toggle(draft[k], p.id) })
                                }
                              />
                              {p.name}
                            </label>
                          ))}
                      </div>
                    </div>
                  ))}
                </>
              )}
              <p>
                {count} active guests · {draft.functions.length} scheduled
              </p>
              {draft.category === "Janazah" && (
                <p className="wf-note">
                  Priority alerts go only to guests who allow them.
                </p>
              )}
              <div className="row">
                <button
                  disabled={busy}
                  onClick={() => open("Official invitation")}
                >
                  Back
                </button>
                <button
                  className="primary"
                  disabled={!count || busy}
                  onClick={() =>
                    run(
                      e
                        ? { op: "edit", ...scope, draft, image }
                        : { op: "create", nonce: data.nonce, draft, image },
                    )
                  }
                >
                  {e
                    ? "Save and notify"
                    : draft.category === "Janazah"
                      ? "Send priority invitation"
                      : "Publish invitation"}
                </button>
              </div>
            </div>
          ) : (
            e && (
              <div className="stack">
                <h3>{e.title}</h3>
                {panel === "Invitation" ? (
                  <>
                    <small>
                      {e.organizer} · {e.category} · {status(e)}
                    </small>
                    {e.description && (
                      <p className="wf-reason">{e.description}</p>
                    )}
                    {e.functions.map((f, i) => (
                      <div className="relation" key={i}>
                        <strong>{f.name}</strong>
                        <span>
                          {slotDate(f)} · {slotTime(f)} PKT
                        </span>
                        <span>{f.venue}</span>
                        {f.map && (
                          <a
                            href={f.map}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MapPin size={15} /> Directions
                          </a>
                        )}
                      </div>
                    ))}
                    {e.hasImage && (
                      <button
                        disabled={busy}
                        onClick={() => run({ op: "image", ...scope })}
                      >
                        Invitation card
                      </button>
                    )}
                    <button onClick={() => open("Guest responses")}>
                      Guest responses · {guests.length}
                    </button>
                    {e.mine && status(e) === "Upcoming" && (
                      <>
                        <button className="primary" onClick={() => edit(e)}>
                          Edit event
                        </button>
                        <button
                          className="danger"
                          onClick={() => open("Cancel invitation?")}
                        >
                          Cancel invitation
                        </button>
                      </>
                    )}
                  </>
                ) : panel === "Invitation card" ? (
                  <>
                    <div
                      role="img"
                      aria-label="Uploaded invitation"
                      className="event-card"
                      style={{ backgroundImage: "url(" + image + ")" }}
                    />
                    <button onClick={() => open("Invitation")}>Back</button>
                  </>
                ) : panel === "Cancel invitation?" ? (
                  <>
                    <p>
                      All invited members will see the cancellation. Responses
                      will close.
                    </p>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => run({ op: "cancel", ...scope })}
                    >
                      Cancel and notify
                    </button>
                  </>
                ) : (
                  <>
                    <div className="row">
                      {responses.map((r) => (
                        <span className="wf-state" key={r}>
                          {guests.filter((g) => g.response === r).length} {r}
                        </span>
                      ))}
                    </div>
                    <label>
                      Filter responses
                      <select
                        value={filter}
                        onChange={(a) => R(a.target.value)}
                      >
                        <option value="">All guests</option>
                        {[...responses, "No response"].map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    {exportAllowed && (
                      <div className="row">
                        <button
                          disabled={busy}
                          onClick={() => attendance("xlsx")}
                        >
                          Excel
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => attendance("pdf")}
                        >
                          PDF
                        </button>
                      </div>
                    )}
                    {guests
                      .filter(
                        (g) =>
                          !filter || filter === (g.response || "No response"),
                      )
                      .map((g) => (
                        <div key={g.id} className="bar wf-line">
                          <strong>{g.name}</strong>
                          <small>{g.response || "No response"}</small>
                        </div>
                      ))}
                  </>
                )}
              </div>
            )
          )}
          {message}
        </Modal>
      )}
    </section>
  );
}
