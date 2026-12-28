"use client";
import { useState, useEffect, useEffectEvent, useRef } from "react";
import {
  FilePenLine,
  LockKeyhole,
  RefreshCw,
  Search,
  KeyRound,
  ExternalLink,
} from "lucide-react";
import { api, Modal, Title } from "./ui";
import {
  type Command,
  type Ticket,
  type Inbox,
  titles,
  labels,
  ticketKey,
  isRegistry,
} from "../../../../requests";

async function send(president: boolean, change: Command): Promise<Inbox> {
  const body = { op: "requests", change };
  if (!president) return (await api(body)).requests;
  const res = await fetch("/api/v1/president", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 401) location.reload();
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Unable to load private complaints.");
  return data.requests;
}
const date = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
const group = (x: Ticket) =>
  x.kind === "Complaint"
    ? "Complaints"
    : x.kind === "Deactivate"
      ? "Deactivation"
      : "Registry";
const identifyRef = (x: Ticket) => x.id + "." + x.version;
export function RequestDesk({
  president = false,
  owner = false,
  registry = false,
  accounts = false,
}: {
  president?: boolean;
  owner?: boolean;
  registry?: boolean;
  accounts?: boolean;
}) {
  const [data, set] = useState<Inbox>(),
    [busy, B] = useState(false),
    [filter, F] = useState("All"),
    [query, Q] = useState(""),
    [error, E] = useState(""),
    [notice, N] = useState("");
  const [selection, S] = useState(""),
    [panel, P] = useState<"review" | "approve" | "reject" | "identity" | "">(
      "",
    ),
    [reference, R] = useState(""),
    [identity, I] = useState("");
  const sequence = useRef(0);
  const items = data?.items || [],
    item = items.find((x) => x.id === selection);
  const who = owner && registry && !president;
  const clear = () => {
    S("");
    P("");
    R("");
    I("");
    E("");
  };
  useEffect(() => {
    let live = true;
    const number = ++sequence.current;
    send(president, { op: "read" })
      .then((r) => {
        if (live && number === sequence.current) set(r);
      })
      .catch((e: Error) => {
        if (live && number === sequence.current) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [president]);
  // A withdrawal or an edit invalidates the review, including a confirmation that was already open.
  const acceptRefresh = useEffectEvent((fresh: Inbox) => {
    if (
      item &&
      !fresh.items.some((x) => x.id === item.id && x.version === item.version)
    ) {
      clear();
      N("The submission changed or was removed. Review the current queue.");
    }
    set(fresh);
  });
  const sync = useEffectEvent(async () => {
    if (busy || document.hidden || !data) return;
    const number = sequence.current;
    try {
      const fresh = await send(president, { op: "read" });
      if (number !== sequence.current) return;
      acceptRefresh(fresh);
    } catch {
      if (number !== sequence.current) return;
      clear();
      set(undefined);
      E("Refresh requests to check your access.");
    }
  });
  useEffect(() => {
    const refresh = () => void sync();
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (!identity) return;
    const hide = () => I("");
    const timer = setTimeout(hide, 30000);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [identity]);
  async function act(change: Command) {
    if (busy) return;
    B(true);
    E("");
    N("");
    const number = ++sequence.current;
    try {
      const result = await send(president, change);
      if (sequence.current !== number) return;
      if (change.op === "identify") {
        I(result.identity || "");
        return;
      }
      set(result);
      clear();
      if (change.op === "approve" || change.op === "reject") {
        N(
          change.op === "approve"
            ? "Approved and removed."
            : "Rejected and removed.",
        );
        if (change.op === "approve" && item && isRegistry(item.kind))
          location.hash = item.kind === "Add" ? "new" : "edit/" + item.target;
        if (change.op === "approve" && item?.kind === "Deactivate")
          location.reload();
      }
    } catch (e) {
      if (change.op !== "identify") {
        set(undefined);
        clear();
      }
      E((e as Error).message || "Refresh and try again.");
    } finally {
      B(false);
    }
  }
  function lookup(value: string) {
    E("");
    I("");
    R(value);
    P("identity");
  }
  const tabs = [
    "All",
    ...(registry ? ["Registry"] : []),
    "Complaints",
    ...(accounts && registry ? ["Deactivation"] : []),
  ];
  const shown = items.filter(
    (x) =>
      (filter === "All" || group(x) === filter) &&
      [titles[x.kind], x.author, x.relative]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const refresh = (
    <button disabled={busy} onClick={() => act({ op: "read" })}>
      <RefreshCw /> Refresh requests
    </button>
  );
  const warning = error && (
    <p role="alert" className="danger">
      {error}
    </p>
  );
  const metrics = [
    ["Registry", FilePenLine, registry],
    ["Complaints", LockKeyhole, true],
    ["Deactivation", KeyRound, registry && accounts],
  ] as const;
  return (
    <section className="wf campaign-desk event-desk work-desk">
      {president ? (
        <div className="bar">
          <h2>Private complaints</h2>
          {refresh}
        </div>
      ) : (
        <Title title="Member requests">
          {who && (
            <button onClick={() => lookup("")}>
              <LockKeyhole />
              Complaint identity
            </button>
          )}
          {refresh}
        </Title>
      )}
      {!panel && warning}
      {notice && <p role="status">{notice}</p>}
      {!data ? (
        !error && <p>Loading requests…</p>
      ) : (
        <>
          {!president && registry && (
            <div className="wf-metrics">
              {metrics.map(
                ([name, Icon, visible]) =>
                  visible && (
                    <button
                      className="panel stack tight"
                      key={name}
                      onClick={() => {
                        F(name);
                        Q("");
                      }}
                    >
                      <span className="bar">
                        <small>{name}</small>
                        <Icon size={19} />
                      </span>
                      <strong>
                        {items.filter((x) => group(x) === name).length}
                      </strong>
                    </button>
                  ),
              )}
            </div>
          )}
          {!president && (
            <div className="tabs row">
              {tabs.map((name) => (
                <button
                  key={name}
                  aria-current={filter === name}
                  onClick={() => {
                    F(name);
                    Q("");
                    N("");
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <section className="table">
            <div className="filters bar">
              <h2>{president ? "Addressed to you" : "Shared requests"}</h2>
              <div className="search">
                <Search />
                <input
                  type="search"
                  aria-label="Search requests"
                  placeholder="Member or category"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
              </div>
            </div>
            {shown.length ? (
              <div className="wf-grid">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Request",
                        "Sender",
                        "Submitted · PKT",
                        "Status",
                        "Action",
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <strong>{titles[x.kind]}</strong>
                          {x.relative && <small>{x.relative}</small>}
                        </td>
                        <td data-field="Sender">{x.author}</td>
                        <td data-field="Submitted · PKT">{date(x.created)}</td>
                        <td data-field="Status">
                          <span className="wf-state" data-state="Pending">
                            Pending
                          </span>
                        </td>
                        <td data-field="Action">
                          <button
                            disabled={busy}
                            onClick={() => {
                              S(x.id);
                              P("review");
                              N("");
                              E("");
                            }}
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="wf-empty">
                {query
                  ? "No matching requests."
                  : president
                    ? "No private complaints pending."
                    : "No pending requests here."}
              </p>
            )}
          </section>
          <p>
            <small>
              Decisions permanently remove submissions. Only pending items
              appear here.
            </small>
          </p>
        </>
      )}
      {panel && (
        <Modal
          title={
            panel === "identity"
              ? "Complaint identity"
              : panel === "approve"
                ? "Approve request?"
                : panel === "reject"
                  ? "Reject request?"
                  : item
                    ? titles[item.kind]
                    : "Request unavailable"
          }
          close={() => {
            if (!busy) clear();
          }}
        >
          <div className="stack">
            {warning}
            {panel === "identity" && who ? (
              <>
                <p>
                  Only the super admin can check an anonymous sender. This
                  action is logged.
                </p>
                <label>
                  Complaint reference
                  <input
                    value={reference}
                    onChange={(e) => {
                      R(e.target.value);
                      I("");
                      E("");
                    }}
                    autoComplete="off"
                    placeholder="Paste the pending complaint reference"
                  />
                </label>
                {identity ? (
                  <p role="status">
                    <strong>Sender</strong> {identity}
                  </p>
                ) : (
                  <button
                    disabled={busy || !reference.trim()}
                    onClick={() => {
                      const [id, v] = reference.trim().split(".");
                      if (!id || !v) {
                        E("Check the complaint reference.");
                        return;
                      }
                      void act({ op: "identify", id, version: Number(v) });
                    }}
                  >
                    Reveal identity
                  </button>
                )}
                <button
                  onClick={() => {
                    if (selection) {
                      I("");
                      R("");
                      E("");
                      P("review");
                    } else clear();
                  }}
                  disabled={busy}
                >
                  Back
                </button>
              </>
            ) : (
              item && (
                <>
                  <div className="bar">
                    <strong>{item.author}</strong>
                    <small>{date(item.created)} PKT</small>
                  </div>
                  {item.target && (
                    <p>
                      <strong>
                        {item.kind === "Add" ? "Related member" : "Member"}
                      </strong>{" "}
                      {item.relative}
                    </p>
                  )}
                  {item.topic && (
                    <p className="wf-reason">
                      <strong>{labels[item.kind][0]}</strong> {item.topic}
                    </p>
                  )}
                  {item.details && (
                    <div>
                      <small>{labels[item.kind][1]}</small>
                      <p className="wf-reason">{item.details}</p>
                    </div>
                  )}
                  {item.kind === "Deactivate" && (
                    <p>
                      Approval signs this member out on every device and
                      suspends their account. Their family record stays in the
                      tree.
                    </p>
                  )}
                  {panel === "review" ? (
                    <>
                      {isRegistry(item.kind) && (
                        <>
                          <p>
                            Registry changes are manual. Open the record before
                            deciding if you need the submitted details alongside
                            the editor.
                          </p>
                          <a
                            href={"/admin#edit/" + item.target}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open record <ExternalLink size={15} />
                          </a>
                          {item.kind === "Add" && (
                            <a
                              href="/admin#new"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Add member <ExternalLink size={15} />
                            </a>
                          )}
                        </>
                      )}
                      {item.anonymous && (
                        <>
                          <small>Complaint reference</small>
                          <code>{identifyRef(item)}</code>
                          {who && (
                            <button onClick={() => lookup(identifyRef(item))}>
                              Check identity
                            </button>
                          )}
                        </>
                      )}
                      <div className="row">
                        <button disabled={busy} onClick={() => P("reject")}>
                          Reject
                        </button>
                        <button
                          disabled={busy}
                          className="primary"
                          onClick={() => P("approve")}
                        >
                          Approve
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        This permanently deletes the submission for everyone,
                        including the sender. There is no history or undo.
                      </p>
                      {panel === "approve" && isRegistry(item.kind) && (
                        <p>
                          The registry editor opens next. Approval by itself
                          leaves the record unchanged.
                        </p>
                      )}
                      <div className="row">
                        <button disabled={busy} onClick={() => P("review")}>
                          Back
                        </button>
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            act({
                              op: panel === "approve" ? "approve" : "reject",
                              ...ticketKey(item),
                            })
                          }
                        >
                          {panel === "reject"
                            ? "Confirm rejection"
                            : item.kind === "Deactivate"
                              ? "Approve and suspend"
                              : isRegistry(item.kind)
                                ? "Approve and open editor"
                                : "Confirm approval"}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
