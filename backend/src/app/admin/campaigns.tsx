"use client";
import { useState, useEffect, type FormEvent } from "react";
import {
  Check,
  RefreshCw,
  Plus,
  Search,
  ClipboardList,
  Megaphone,
  Undo2,
} from "lucide-react";
import { api, Modal, Title } from "./ui";
import {
  pendingCount,
  dueCount,
  type Fundraising,
  type Command,
  type Campaign,
  type Refund,
} from "../../../../fundraising";
import { pkr, positiveRupees } from "../../../../welfare";
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
const tabs = ["Approvals", "Open", "Ended", "Rejected", "Refunds due"] as const;
type Tab = (typeof tabs)[number];
type Panel =
  | "Campaign review"
  | "Campaign details"
  | "Manual contribution"
  | "Record external refund"
  | "Contributions"
  | "Refunds"
  | "Comments";
async function load(change: Command): Promise<Fundraising> {
  return (await api({ op: "fundraising", change })).fundraising;
}
const pair = (key: string, value: string) => (
  <div className="bar wf-line">
    <small>{key}</small>
    <strong>{value}</strong>
  </div>
);
export function CampaignDesk() {
  const [data, set] = useState<Fundraising>(),
    [tab, T] = useState<Tab>("Approvals"),
    [query, Q] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [panel, M] = useState<Panel>(),
    [selected, S] = useState(""),
    [external, X] = useState(true),
    [refund, R] = useState<Refund>();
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
  const all = data?.campaigns || [];
  const c = all.find((x) => x.id === selected);
  const label = (id: string) =>
    data?.people.find((p) => p.id === id)?.name || "Former member";
  const open = (page: Panel, campaign?: Campaign) => {
    M(page);
    if (campaign) S(campaign.id);
    X(true);
    E("");
    N("");
  };
  const changeTab = (next: Tab) => {
    T(next);
    Q("");
    E("");
    N("");
  };
  async function run(a: Command) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const d = await load(a);
      set(d);
      M(undefined);
      if (a.op === "review") {
        changeTab(a.approve ? "Open" : "Rejected");
        N(a.approve ? "Campaign published." : "Campaign rejected.");
      }
      if (a.op === "manual")
        N("Contribution sent to the organizer for acceptance.");
      if (a.op === "refund") N("External refund recorded.");
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  const refresh = (
    <button disabled={busy} onClick={() => run({ op: "read" })}>
      <RefreshCw />
      Refresh
    </button>
  );
  if (!data)
    return (
      <>
        <Title title="Fundraising">{refresh}</Title>
        <p>{error || "Loading campaigns…"}</p>
      </>
    );
  const scopes = (r: Campaign) => ({ id: r.id, version: r.version });
  const matches = (x: Campaign, key: Tab) =>
    key === "Approvals"
      ? x.status === "Pending"
      : key === "Refunds due"
        ? dueCount(x) > 0
        : key === "Ended"
          ? ["Cancelled", "Closed"].includes(x.status)
          : x.status === key;
  const rows = all.filter(
    (x) =>
      matches(x, tab) &&
      [x.title, x.organizer, x.purpose]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const metrics = [
    [
      "Approvals",
      ClipboardList,
      all.filter((x) => matches(x, "Approvals")).length,
    ],
    ["Open", Megaphone, all.filter((x) => matches(x, "Open")).length],
    ["Refunds due", Undo2, all.reduce((n, x) => n + dueCount(x), 0)],
  ] as const;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!c) return;
    const f = new FormData(e.currentTarget),
      get = (name: string) => String(f.get(name) || "").trim();
    if (panel === "Manual contribution")
      return run({
        op: "manual",
        ...scopes(c),
        amount: get("amount"),
        anonymous: f.has("anonymous"),
        ...(external
          ? { external: get("external") }
          : { member: get("member") }),
      });
    if (panel === "Record external refund" && refund)
      return run({
        op: "refund",
        ...scopes(c),
        refund: refund.id,
        reference: get("reference"),
      });
  }
  return (
    <section className="wf campaign-desk">
      <Title title="Fundraising">{refresh}</Title>
      <div className="wf-metrics">
        {metrics.map(([key, Icon, count]) => (
          <button
            key={key}
            className="panel stack tight"
            onClick={() => changeTab(key)}
          >
            <span className="bar">
              <span>
                {key === "Open"
                  ? "Open campaigns"
                  : key === "Approvals"
                    ? "Awaiting approval"
                    : key}
              </span>
              <Icon size={19} />
            </span>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      <div className="tabs row">
        {tabs.map((x) => (
          <button key={x} aria-current={tab === x} onClick={() => changeTab(x)}>
            {x}
          </button>
        ))}
      </div>
      {notice && (
        <p role="status" className="wf-note">
          <Check />
          {notice}
        </p>
      )}
      {error && !panel && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <section className="table">
        <div className="filters bar">
          <h2>
            {tab === "Approvals"
              ? "Campaign approvals"
              : tab === "Refunds due"
                ? "Refunds due"
                : tab + " campaigns"}
          </h2>
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Search campaigns"
              value={query}
              onChange={(e) => Q(e.target.value)}
              placeholder="Search campaign or organizer"
            />
          </div>
        </div>
        <div className="wf-grid">
          <table>
            <thead>
              <tr>
                {["Campaign", "Organizer", "Raised", "Status", "Actions"].map(
                  (k) => (
                    <th key={k}>{k}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.title}</strong>
                    <small>
                      {r.purpose} · {day(r.created)}
                    </small>
                  </td>
                  <td data-field="Organizer">{r.organizer}</td>
                  <td data-field="Raised">{pkr(r.raised)}</td>
                  <td data-field="Status">
                    <span
                      className="wf-state"
                      data-state={r.status === "Open" ? "Approved" : r.status}
                    >
                      {r.status}
                    </span>
                    {dueCount(r) > 0 && <small>{dueCount(r)} due</small>}
                  </td>
                  <td>
                    <button
                      onClick={() =>
                        open(
                          tab === "Refunds due"
                            ? "Refunds"
                            : r.status === "Pending"
                              ? "Campaign review"
                              : "Campaign details",
                          r,
                        )
                      }
                    >
                      {tab === "Approvals"
                        ? "Review"
                        : tab === "Refunds due"
                          ? "Refunds"
                          : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="wf-empty">
              {query
                ? "No matching campaigns."
                : tab === "Approvals"
                  ? "New campaigns will appear here for review."
                  : tab === "Refunds due"
                    ? "No outstanding refunds."
                    : "No campaigns in this view."}
            </p>
          )}
        </div>
      </section>
      {panel && c && (
        <Modal
          title={panel}
          close={() => {
            M(undefined);
            E("");
          }}
        >
          <form key={panel} className="stack" onSubmit={submit}>
            <h3>{c.title}</h3>
            {panel === "Campaign review" || panel === "Campaign details" ? (
              <>
                <p className="wf-reason">{c.description}</p>
                {pair("Organizer", c.organizer)}
                {pair("Purpose", c.purpose)}
                {pair("Recipient", c.recipient)}
                {c.instructions && (
                  <p className="wf-reason">{c.instructions}</p>
                )}
                {pair(
                  "Audience",
                  c.everyone ? "Entire biradari" : "Selected audience",
                )}
                {c.branches.length > 0 && (
                  <p>Branches · {c.branches.map(label).join(", ")}</p>
                )}
                {c.individuals.length > 0 && (
                  <p>Members · {c.individuals.map(label).join(", ")}</p>
                )}
                {pair("Target", c.target ? pkr(c.target) : "No target")}
                {pair("Deadline", c.deadline || "No deadline")}
                {c.status === "Pending" ? (
                  <div className="row">
                    {[true, false].map((approve) => (
                      <button
                        type="button"
                        className={approve ? "primary" : ""}
                        key={String(approve)}
                        disabled={busy}
                        onClick={() =>
                          run({ op: "review", ...scopes(c), approve })
                        }
                      >
                        {approve ? "Approve and publish" : "Reject"}
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    {pair("Raised", pkr(c.raised))}
                    {c.closed && pair("Unused", pkr(c.unused))}
                    {c.status === "Open" && (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => open("Manual contribution")}
                      >
                        <Plus />
                        Record contribution
                      </button>
                    )}
                    <button type="button" onClick={() => open("Contributions")}>
                      Contributions · {c.gifts.length} ({pendingCount(c)}{" "}
                      pending)
                    </button>
                    {c.closed && (
                      <button type="button" onClick={() => open("Refunds")}>
                        Refunds · {dueCount(c)} due
                      </button>
                    )}
                    <button type="button" onClick={() => open("Comments")}>
                      Comments · {c.comments.length}
                    </button>
                  </>
                )}
              </>
            ) : panel === "Manual contribution" ? (
              <>
                <label>
                  Source
                  <select
                    value={external ? "external" : "member"}
                    onChange={(e) => X(e.target.value === "external")}
                  >
                    <option value="external">External donor</option>
                    <option value="member">Member without an account</option>
                  </select>
                </label>
                {external ? (
                  <label>
                    Donor name
                    <input required name="external" maxLength={120} />
                  </label>
                ) : (
                  <label>
                    Member
                    <select name="member" required defaultValue="">
                      <option value="" disabled>
                        Choose a member
                      </option>
                      {data.people
                        .filter((p) => p.eligible)
                        .map((p) => (
                          <option value={p.id} key={p.id}>
                            {p.name} · {p.id.slice(0, 6)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Amount (PKR)
                  <input
                    type="text"
                    inputMode="numeric"
                    name="amount"
                    required
                    pattern={positiveRupees.source}
                    title="Enter whole rupees, at least PKR 1."
                    placeholder="0"
                  />
                </label>
                <label className="check">
                  <input type="checkbox" name="anonymous" defaultChecked />
                  Anonymous in the campaign
                </label>
                <p>
                  The organizer must accept this contribution before it counts
                  toward the total.
                </p>
                <button className="primary" disabled={busy}>
                  Submit contribution
                </button>
              </>
            ) : panel === "Contributions" ? (
              <>
                {!c.gifts.length && <p>No contributions yet.</p>}
                {c.gifts.map((g) => (
                  <div className="wf-line stack tight" key={g.id}>
                    <div className="bar">
                      <strong>{g.donor}</strong>
                      {pkr(g.amount)}
                    </div>
                    <small>
                      {g.status} · {day(g.created)}
                      {g.anonymous ? " · Anonymous" : ""}
                      {g.manual ? " · Manual" : ""}
                    </small>
                  </div>
                ))}
              </>
            ) : panel === "Comments" ? (
              <>
                {!c.comments.length && <p>No comments yet.</p>}
                {c.comments.map((m) => (
                  <div className="wf-line stack tight" key={m.id}>
                    <strong>
                      {m.author} · {day(m.created)}
                    </strong>
                    <p className="wf-reason">{m.body}</p>
                  </div>
                ))}
              </>
            ) : panel === "Refunds" ? (
              <>
                {pair("Total to return", pkr(c.unused))}
                {!c.refunds.length && <p>No refunds required.</p>}
                {c.refunds.map((r) => (
                  <div className="wf-line stack tight" key={r.id}>
                    <div className="bar">
                      <strong>{r.donor}</strong>
                      <strong>{pkr(r.amount)}</strong>
                    </div>
                    <small>Contributed {pkr(r.contributed)}</small>
                    {r.paid ? (
                      <p>
                        Recorded {day(r.paid)} · {r.reference}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          R(r);
                          open("Record external refund");
                        }}
                      >
                        Record refund
                      </button>
                    )}
                  </div>
                ))}
              </>
            ) : (
              refund && (
                <>
                  {pair("Contributor", refund.donor)}
                  {pair("Amount", pkr(refund.amount))}
                  <p>
                    Record only after the contributor has received this amount
                    outside TiwanaConnect.
                  </p>
                  <label>
                    Payment reference or cash details
                    <input required name="reference" maxLength={160} />
                  </label>
                  <button className="primary" disabled={busy}>
                    Confirm refund paid
                  </button>
                </>
              )
            )}
            {panel !== "Campaign review" && panel !== "Campaign details" && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  open(
                    panel === "Record external refund"
                      ? "Refunds"
                      : "Campaign details",
                  )
                }
              >
                Back
              </button>
            )}
            {error && (
              <p className="danger" role="alert">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}
