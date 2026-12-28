"use client";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import {
  Plus,
  RefreshCw,
  Download,
  Printer,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Search,
  Check,
} from "lucide-react";
import { api, Title, Modal } from "./ui";
import {
  pkr,
  wholeRupees,
  positiveRupees,
  channels,
  canPay,
  type Aid,
  type Welfare,
  type WelfareAction,
  type Method,
  type Transfer,
  type Payment,
  type Gift,
  type FundSummary,
} from "../../../../welfare";
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
async function load(
  president: boolean,
  change: WelfareAction,
  version?: number,
): Promise<Welfare> {
  const b = { op: "welfare", change, version };
  if (!president) return (await api(b)).welfare;
  const res = await fetch("/api/v1/president", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  if (res.status === 401) location.reload();
  const payload = await res.json();
  if (!res.ok) throw Error(payload.error);
  return payload.welfare;
}
function amount(label: string, value?: string, allowZero = false) {
  return (
    <label>
      {label}
      <input
        name="amount"
        required
        type="text"
        inputMode="numeric"
        pattern={(allowZero ? wholeRupees : positiveRupees).source}
        title={
          allowZero
            ? "Enter whole rupees, including zero."
            : "Enter whole rupees, at least PKR 1."
        }
        placeholder="0"
        defaultValue={value}
      />
    </label>
  );
}
function transfer(row?: Transfer) {
  return (
    <>
      {amount("Amount (PKR)", row?.amount)}
      <label>
        Payment method
        <select name="method" defaultValue={row?.method}>
          {channels.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Transfer reference or cash details
        <input
          name="reference"
          required
          maxLength={120}
          defaultValue={row?.reference}
        />
      </label>
    </>
  );
}
function Grid({
  head,
  children,
  empty,
}: {
  head: string[];
  children: ReactNode;
  empty?: string;
}) {
  return (
    <div className="wf-grid">
      <table>
        <thead>
          <tr>
            {head.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="wf-empty">{empty}</p>}
    </div>
  );
}
function status(s: string) {
  return (
    <span className="wf-state" data-state={s}>
      {s}
    </span>
  );
}
function info(label: string, value: ReactNode) {
  return (
    <div className="bar wf-line">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
type Dialog = {
  title: string;
  fund?: FundSummary;
  gift?: Gift;
  aid?: Aid;
  payment?: Payment;
  approve?: boolean;
};
export function WelfareDesk({ president = false }: { president?: boolean }) {
  const [w, set] = useState<Welfare>(),
    [tab, T] = useState(president ? "Approvals" : "Ledger"),
    [modal, M] = useState<Dialog>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [state, S] = useState(""),
    [external, X] = useState(false),
    [printed, P] = useState<string[][]>();
  useEffect(() => {
    let live = true;
    load(president, { op: "read" })
      .then((v) => {
        if (live) set(v);
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [president]);
  function switchTo(next: string) {
    T(next);
    Q("");
    F("");
    S("");
    N("");
    E("");
  }
  function open(v?: Dialog) {
    M(v);
    X(false);
    E("");
    N("");
  }
  async function run(change: WelfareAction, after?: string) {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      const data = await load(president, change, w?.version);
      if (data.document) {
        const a = document.createElement("a");
        a.download = data.document.name;
        a.href = URL.createObjectURL(
          new Blob(
            [Uint8Array.from(atob(data.document.data), (c) => c.charCodeAt(0))],
            { type: "application/octet-stream" },
          ),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        return;
      }
      set(data);
      M(undefined);
      if (after) switchTo(after);
      if (change.op !== "read")
        N(
          change.op === "pay"
            ? "Payment recorded."
            : change.op === "decide"
              ? "Decision recorded."
              : change.op === "review" || change.op === "request"
                ? "Assistance updated. Check its status before paying."
                : "Changes saved.",
        );
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  async function exportFile(format: string) {
    try {
      B(true);
      E("");
      const r = await api({ op: "welfare", format });
      if (format === "pdf") P(r.rows);
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  const refresh = (
    <button onClick={() => run({ op: "read" })} disabled={busy}>
      <RefreshCw />
      Refresh
    </button>
  );
  if (!w)
    return (
      <section className="bar panel">
        <p>{error || "Loading welfare…"}</p>
        {refresh}
      </section>
    );
  const { funds, donations, cases } = w;
  const find = (id: string) => funds.find((f) => f.id === id)!;
  const totals = (key: "credit" | "debit" | "balance") =>
    pkr(String(funds.reduce((sum, f) => sum + BigInt(f[key]), 0n)));
  const metrics = [
    ["Available balance", totals("balance"), Wallet],
    ["Contributions", totals("credit"), ArrowDownLeft],
    ["Distributed", totals("debit"), ArrowUpRight],
  ] as const;
  const matches = (fundId: string, search: string, status: string) =>
    (!filter || fundId === filter) &&
    (!state || state === status) &&
    search.toLowerCase().includes(q.toLowerCase().trim());
  const pending = cases.filter((a) => a.status === "Awaiting president");
  const list = (tab === "Approvals" ? pending : cases).filter((a) =>
    matches(a.fundId, a.recipient + " " + a.reason, a.status),
  );
  const gifts = donations.filter((d) =>
    matches(d.fundId, d.donor + " " + d.reference, d.status),
  );
  const fundSelect = (
    <label>
      Fund
      <select name="fundId" required>
        {funds.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
    </label>
  );
  const memberSelect = (
    <label>
      Family member
      <select name="member" required defaultValue="">
        <option value="" disabled>
          Select a member
        </option>
        {w.people?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.id.slice(0, 6)}
          </option>
        ))}
      </select>
    </label>
  );
  const { title, fund, gift, aid, payment, approve } = modal || {};
  const correction = title === "Correct transaction";
  const limit =
    w.limit === undefined
      ? "All cases require presidential approval until a limit is set."
      : "Cases above " +
        pkr(w.limit) +
        " require approval from the president before payment.";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      get = (k: string) => String(f.get(k) || "").trim();
    const amount = get("amount"),
      ref = {
        amount,
        method: get("method") as Method,
        reference: get("reference"),
      },
      fundId = get("fundId");
    if (title === "New fund" || title === "Edit fund")
      return run({
        op: "fund",
        id: fund?.id,
        name: get("name"),
        description: get("description"),
      });
    if (title === "Fund settings")
      return run({
        op: "settings",
        limit: amount,
        methods: Object.fromEntries(channels.map((c) => [c, get(c)])) as Record<
          Method,
          string
        >,
      });
    if (correction)
      return run({
        op: "correct",
        kind: gift ? "donation" : "payment",
        id: (gift || payment)!.id,
        ...ref,
        note: get("note"),
      });
    if (title === "Direct assistance")
      return run(
        {
          op: "request",
          member: get("member"),
          amount,
          reason: get("reason"),
          fundId,
        },
        "Assistance",
      );
    if (title === "Record contribution")
      return run(
        {
          op: "donate",
          fundId,
          ...ref,
          ...(external
            ? { external: get("external") }
            : { member: get("member") }),
          anonymous: f.has("anonymous"),
        },
        "Contributions",
      );
    if (title === "Record payment" && aid)
      return run({ op: "pay", id: aid.id, ...ref }, "Assistance");
  }
  if (printed)
    return (
      <section className="printout">
        <div className="bar">
          <button onClick={() => P(undefined)}>Back</button>
          <button onClick={() => window.print()}>
            <Printer />
            Print or save PDF
          </button>
        </div>
        <h1>Welfare statement</h1>
        <p>All funds · {date(new Date().toISOString())}</p>
        <table>
          <tbody>
            {printed.map((row, i) => (
              <tr key={i}>
                {row.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  const add =
    tab === "Assistance"
      ? "Direct assistance"
      : tab === "Contributions"
        ? "Record contribution"
        : "New fund";
  return (
    <section className="wf">
      {president ? (
        <div className="bar heading">
          <h2>Welfare approvals</h2>
          {refresh}
        </div>
      ) : (
        <Title title="Welfare">
          {refresh}
          <button className="primary" onClick={() => open({ title: add })}>
            <Plus />
            {add}
          </button>
        </Title>
      )}
      <div className="tabs row">
        {(president
          ? ["Approvals", "Assistance"]
          : ["Ledger", "Contributions", "Assistance"]
        ).map((t) => (
          <button key={t} aria-current={tab === t} onClick={() => switchTo(t)}>
            {t}
            {t === "Approvals" ? " (" + pending.length + ")" : ""}
          </button>
        ))}
        {w.canConfigure && (
          <button onClick={() => open({ title: "Fund settings" })}>
            Fund settings
          </button>
        )}
      </div>
      {error && !modal && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="wf-note">
          <Check />
          {notice}
        </p>
      )}
      {tab === "Ledger" ? (
        <>
          <div className="wf-metrics">
            {metrics.map(([label, value, Icon]) => (
              <div key={label} className="panel stack tight">
                <div className="bar">
                  <small>{label}</small>
                  <Icon size={19} />
                </div>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="table">
            <div className="filters bar">
              <h2>Fund balances</h2>
              {w.canExport && (
                <div className="row">
                  <button disabled={busy} onClick={() => exportFile("xlsx")}>
                    <Download />
                    Excel
                  </button>
                  <button disabled={busy} onClick={() => exportFile("pdf")}>
                    <Printer />
                    PDF
                  </button>
                </div>
              )}
            </div>
            <Grid
              head={["Fund", "Received", "Distributed", "Available", "Actions"]}
            >
              {funds.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.name}</strong>
                    {f.description && <small>{f.description}</small>}
                  </td>
                  <td data-field="Received">{pkr(f.credit)}</td>
                  <td data-field="Distributed">{pkr(f.debit)}</td>
                  <td data-field="Available">
                    <strong>{pkr(f.balance)}</strong>
                  </td>
                  <td>
                    <button
                      onClick={() => open({ title: "Edit fund", fund: f })}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </Grid>
          </section>
          <div className="panel bar wf-pending">
            <div className="stack tight">
              <h2>Review queue</h2>
              <small>{limit}</small>
            </div>
            <div className="row">
              {["Contributions", "Assistance"].map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    switchTo(t);
                    S("Pending");
                  }}
                >
                  {t} ·{" "}
                  {
                    (t === "Contributions" ? donations : cases).filter(
                      (i) => i.status === "Pending",
                    ).length
                  }
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <section className="table">
          <div className="filters row">
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Search records"
                placeholder={
                  tab === "Contributions"
                    ? "Search donor or reference"
                    : "Search recipient or reason"
                }
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter fund"
              value={filter}
              onChange={(e) => F(e.target.value)}
            >
              <option value="">All funds</option>
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            {tab !== "Approvals" && (
              <select
                aria-label="Filter status"
                value={state}
                onChange={(e) => S(e.target.value)}
              >
                <option value="">All statuses</option>
                {(tab === "Contributions"
                  ? ["Pending", "Verified", "Rejected"]
                  : [
                      "Pending",
                      "Awaiting president",
                      "Approved",
                      "Partially paid",
                      "Paid",
                      "Rejected",
                      "Declined",
                    ]
                ).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          {tab === "Contributions" ? (
            <Grid
              head={["Donor", "Fund", "Amount", "Status", "Actions"]}
              empty={!gifts.length ? "No matching contributions." : ""}
            >
              {gifts.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.donor}
                    <small>
                      {date(d.created)}
                      {d.anonymous ? " · Anonymous" : ""}
                    </small>
                  </td>
                  <td data-field="Fund">{find(d.fundId).name}</td>
                  <td data-field="Amount">{pkr(d.amount)}</td>
                  <td data-field="Status">{status(d.status)}</td>
                  <td>
                    <button
                      onClick={() => open({ title: "Payment review", gift: d })}
                    >
                      {d.status === "Pending" ? "Verify" : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </Grid>
          ) : (
            <Grid
              head={[
                "Recipient",
                "Fund",
                "Requested",
                "Paid",
                "Status",
                "Actions",
              ]}
              empty={
                !list.length
                  ? tab === "Approvals"
                    ? "No payments need your approval."
                    : "No matching requests."
                  : ""
              }
            >
              {list.map((a) => (
                <tr key={a.id}>
                  <td>
                    {a.recipient}
                    <small>
                      {date(a.created)} · {a.direct ? "Direct" : "Request"}
                    </small>
                  </td>
                  <td data-field="Fund">{find(a.fundId).name}</td>
                  <td data-field="Requested">{pkr(a.amount)}</td>
                  <td data-field="Paid">{pkr(a.paid)}</td>
                  <td data-field="Status">{status(a.status)}</td>
                  <td>
                    <button
                      onClick={() =>
                        open({ title: "Confidential assistance", aid: a })
                      }
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </Grid>
          )}
        </section>
      )}
      {modal && (
        <Modal title={title!} close={() => open()}>
          <form key={title} className="stack" onSubmit={submit}>
            {(title === "New fund" || title === "Edit fund") && (
              <>
                <label>
                  Fund name
                  <input
                    required
                    name="name"
                    maxLength={100}
                    defaultValue={fund?.name}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength={360}
                    defaultValue={fund?.description}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Save fund
                </button>
              </>
            )}
            {title === "Fund settings" && (
              <>
                {amount("Presidential approval limit (PKR)", w.limit, true)}
                <p>
                  The full case amount is checked across all installments. Zero
                  requires approval for every case. Changes apply to unpaid
                  amounts.
                </p>
                <h3>Payment instructions for members</h3>
                {channels.map((c) => (
                  <label key={c}>
                    {c}
                    <textarea
                      name={c}
                      maxLength={350}
                      defaultValue={w.methods[c]}
                      placeholder="Optional instructions"
                    />
                  </label>
                ))}
                <button className="primary" disabled={busy}>
                  Save settings
                </button>
              </>
            )}
            {title === "Record contribution" && (
              <>
                {fundSelect}
                <label>
                  Donor type
                  <select
                    value={external ? "external" : "member"}
                    onChange={(e) => X(e.target.value === "external")}
                  >
                    <option value="member">Family member</option>
                    <option value="external">External donor</option>
                  </select>
                </label>
                {external ? (
                  <label>
                    Donor name
                    <input name="external" required maxLength={100} />
                  </label>
                ) : (
                  memberSelect
                )}
                {transfer()}
                <label className="check">
                  <input type="checkbox" name="anonymous" defaultChecked />
                  Hide donor name from other members
                </label>
                <p>
                  Record only payments you have received. This updates the fund
                  immediately.
                </p>
                <button className="primary" disabled={busy}>
                  Record contribution
                </button>
              </>
            )}
            {title === "Direct assistance" && (
              <>
                {fundSelect}
                {memberSelect}
                {amount("Requested amount (PKR)")}
                <label>
                  Reason
                  <textarea required name="reason" maxLength={2500} />
                </label>
                <p>{limit} No money is deducted until a payment is recorded.</p>
                <button className="primary" disabled={busy}>
                  Create assistance case
                </button>
              </>
            )}
            {correction && (
              <>
                {transfer(gift || payment)}
                <label>
                  Reason for correction
                  <textarea name="note" required maxLength={300} />
                </label>
                <p>
                  Previous and new values will appear in the restricted activity
                  log.
                </p>
                <button className="primary" disabled={busy}>
                  Save correction
                </button>
              </>
            )}
            {gift && !correction && (
              <>
                {info("Donor", gift.donor)}
                {info("Fund", find(gift.fundId).name)}
                {info("Amount", pkr(gift.amount))}
                {info("Method", gift.method)}
                {info("Reference", gift.reference)}
                {info(
                  "Name visible",
                  gift.anonymous ? "No" : "Subject to profile privacy",
                )}
                {info("Status", status(gift.status))}
                {gift.status === "Pending" ? (
                  <div className="row">
                    {[true, false].map((v) => (
                      <button
                        key={String(v)}
                        type="button"
                        disabled={busy}
                        className={v ? "primary" : ""}
                        onClick={() =>
                          run({ op: "verify", id: gift.id, approve: v })
                        }
                      >
                        {v ? "Verify payment" : "Reject"}
                      </button>
                    ))}
                  </div>
                ) : (
                  gift.status === "Verified" && (
                    <button
                      type="button"
                      onClick={() =>
                        open({ title: "Correct transaction", gift })
                      }
                    >
                      Correct transaction
                    </button>
                  )
                )}
              </>
            )}
            {aid && !correction && (
              <>
                {info("Recipient", aid.recipient)}
                {info(find(aid.fundId).name, pkr(aid.amount))}
                {info("Already paid", pkr(aid.paid))}
                {info("Remaining", pkr(aid.remaining))}
                {info("Fund balance", pkr(find(aid.fundId).balance))}
                {title === "Record payment" ? (
                  <>
                    {transfer()}
                    <p>
                      Record an installment after payment outside TiwanaConnect.
                      The balance will decrease immediately.
                    </p>
                    <button className="primary" disabled={busy}>
                      Record payment
                    </button>
                  </>
                ) : approve !== undefined ? (
                  <>
                    <p>
                      {approve
                        ? "Approve the full assistance case, including any installments?"
                        : "Decline the remaining assistance for this case?"}
                    </p>
                    <button
                      className="primary"
                      type="button"
                      disabled={busy}
                      onClick={() => run({ op: "decide", id: aid.id, approve })}
                    >
                      {approve ? "Confirm approval" : "Confirm decline"}
                    </button>
                  </>
                ) : (
                  <>
                    {info("Status", status(aid.status))}
                    <p className="wf-reason">{aid.reason}</p>
                    {aid.filename && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run({ op: "document", id: aid.id })}
                      >
                        <FileText />
                        Download {aid.filename}
                      </button>
                    )}
                    {aid.payments.map((p) => (
                      <div key={p.id} className="wf-line stack tight">
                        <strong>
                          {date(p.created)} · {pkr(p.amount)}
                        </strong>
                        <small>
                          {p.method} · {p.reference}
                        </small>
                        {!president && (
                          <button
                            type="button"
                            onClick={() =>
                              open({ title: "Correct transaction", payment: p })
                            }
                          >
                            Correct transaction
                          </button>
                        )}
                      </div>
                    ))}
                    {aid.status === "Pending" && !president && (
                      <>
                        <p>{limit}</p>
                        <div className="row">
                          {[true, false].map((v) => (
                            <button
                              key={String(v)}
                              type="button"
                              disabled={busy}
                              className={v ? "primary" : ""}
                              onClick={() =>
                                run({ op: "review", id: aid.id, approve: v })
                              }
                            >
                              {v ? "Approve request" : "Reject"}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {aid.status === "Awaiting president" && president && (
                      <div className="row">
                        {[true, false].map((v) => (
                          <button
                            key={String(v)}
                            type="button"
                            className={v ? "primary" : ""}
                            onClick={() =>
                              open({
                                title: v
                                  ? "Approve assistance"
                                  : "Decline assistance",
                                aid,
                                approve: v,
                              })
                            }
                          >
                            {v ? "Approve" : "Decline"}
                          </button>
                        ))}
                      </div>
                    )}
                    {!president &&
                      canPay(aid.status) &&
                      (find(aid.fundId).balance === "0" ? (
                        <p className="danger">
                          Insufficient funds. No balance is available.
                        </p>
                      ) : (
                        <button
                          type="button"
                          className="primary"
                          onClick={() => open({ title: "Record payment", aid })}
                        >
                          Record payment
                        </button>
                      ))}
                  </>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="danger">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}
