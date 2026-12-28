"use client";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronRight,
  FileSpreadsheet,
  Printer,
  ScrollText,
  Users,
  Vote,
  Wallet,
} from "lucide-react";
import { api, can, Title, type Controls } from "./ui";
import { descendants } from "@/lib/registry";

const reports = [
  [
    "export",
    "Family registry",
    "Registry",
    Users,
    "Birth, death and family status. Private names and details are masked.",
  ],
  [
    "welfare",
    "Financial statements",
    "Welfare",
    Wallet,
    "Fund balances and verified transactions in whole PKR. No recipient or donor names.",
  ],
  [
    "events",
    "Event attendance",
    "Events",
    CalendarDays,
    "Invited members and RSVP status for one event. Private names stay hidden.",
  ],
  [
    "governance",
    "Election results",
    "Elections",
    Vote,
    "Turnout and totals for a certified election. No ballots or voter names.",
  ],
  [
    "network",
    "Professional directory",
    "Professional network",
    BookOpen,
    "Published listings and contact details shared with the whole family.",
  ],
] as const;
type Options = {
  events: { id: string; title: string; cancelled: boolean; created: string }[];
  elections: { id: string; certified: string }[];
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
export function Reports({
  data,
  go,
  fail,
  selection,
}: { selection?: string } & Controls) {
  const [options, setOptions] = useState<Options>(),
    [status, setStatus] = useState(""),
    [key, select] = useState(""),
    [scope, setScope] = useState("active"),
    [rows, setRows] = useState<string[][]>(),
    [error, setError] = useState("");
  const available = reports.filter(
    ([, , right]) =>
      can(data, right) && (right !== "Elections" || can(data, "Registry")),
  );
  const current = available.find(([op]) => op === selection);
  const op = current?.[0];
  const needsChoice = op === "events" || op === "governance";
  useEffect(() => {
    if (!needsChoice) return;
    let live = true;
    api({ op: "reportOptions" })
      .then((r) => {
        if (live) setOptions(r);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [needsChoice]);
  if (!current)
    return (
      <>
        <Title title="Reports and exports" />
        <section className="panel stack">
          <div className="bar">
            <h2>Family reports</h2>
            <span className="pill">Excel / PDF</span>
          </div>
          <p>
            Choose a report to review the fields and records you can export.
          </p>
          {!available.length && (
            <p>
              No reports are enabled for your role. Contact the super admin.
            </p>
          )}
          {available.map(([path, name, , Icon, detail]) => (
            <button
              className="report-item"
              key={path}
              onClick={() => go("reports/" + path)}
            >
              <Icon />
              <span>
                <strong>{name}</strong>
                <small>{detail}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </section>
      </>
    );
  const [, title, , , description] = current;
  const optionsForSelect =
    op === "events"
      ? options?.events.map((e) => [
          e.id,
          e.title +
            (e.cancelled ? " · Cancelled" : "") +
            " · " +
            date(e.created),
        ])
      : options?.elections.map((e) => [
          e.id,
          "Certified " + date(e.certified) + " · " + e.id.slice(0, 6),
        ]);
  const branch =
    key && op === "export" ? descendants(key, data.links) : undefined;
  const members =
    op === "export"
      ? data.people.filter(
          (p) =>
            (scope === "all" || p.archived === (scope === "archived")) &&
            (!branch || branch.has(p.id)),
        )
      : [];
  const disabled =
    !!status || (needsChoice && !key) || (op === "export" && !members.length);
  const founder = data.people.find((x) => x.id === key);
  const section =
    op === "export"
      ? ["Active records", "Archived records", "All records"][
          ["active", "archived", "all"].indexOf(scope)
        ] +
        (branch
          ? " · " +
            (founder?.visible || founder?.gender === "Male"
              ? founder.name
              : "Selected branch")
          : "")
      : optionsForSelect?.find(([id]) => id === key)?.[1];
  async function build(format: "preview" | "xlsx" | "pdf") {
    setStatus(format);
    fail("");
    setError("");
    try {
      const r = await api({
        op,
        format,
        ...(op === "events"
          ? { id: key }
          : op === "governance"
            ? { result: key }
            : op === "export"
              ? { ids: members.map((m) => m.id) }
              : {}),
      });
      if (format !== "xlsx") {
        setRows(r.rows);
        if (format === "pdf")
          requestAnimationFrame(() =>
            requestAnimationFrame(() => window.print()),
          );
      }
    } catch (e) {
      setRows(undefined);
      setError((e as Error).message);
    } finally {
      setStatus("");
    }
  }
  return (
    <>
      <Title title={title}>
        <button onClick={() => go("reports")}>
          <ArrowLeft />
          All reports
        </button>
      </Title>
      <section className="panel stack report-filters">
        <p>{description}</p>
        {needsChoice &&
          (optionsForSelect?.length ? (
            <label>
              {op === "events" ? "Event" : "Certified election"}
              <select
                value={key}
                disabled={!!status}
                onChange={(e) => {
                  select(e.target.value);
                  setRows(undefined);
                }}
              >
                <option value="">Choose a record</option>
                {optionsForSelect.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            !error && (
              <p>
                {!options
                  ? "Loading…"
                  : op === "events"
                    ? "No events yet."
                    : "No certified results yet."}
              </p>
            )
          ))}
        {op === "export" && (
          <div className="fields">
            <label>
              Record status
              <select
                value={scope}
                disabled={!!status}
                onChange={(e) => {
                  setScope(e.target.value);
                  setRows(undefined);
                }}
              >
                <option value="active">Active records</option>
                <option value="archived">Archived records</option>
                <option value="all">All records</option>
              </select>
            </label>
            <label>
              Family branch
              <select
                value={key}
                disabled={!!status}
                onChange={(e) => {
                  select(e.target.value);
                  setRows(undefined);
                }}
              >
                <option value="">All branches</option>
                {data.people
                  .filter((p) => p.founder)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.gender === "Female" && !p.visible
                        ? "Restricted founder · " + p.id.slice(0, 6)
                        : p.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}
        {op === "export" && !members.length && (
          <p>No members match this selection.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <button
            disabled={disabled}
            className="primary"
            onClick={() => build("preview")}
          >
            <ScrollText />
            {rows ? "Refresh preview" : "Preview report"}
          </button>
          {rows && rows.length > 1 && (
            <>
              <button disabled={disabled} onClick={() => build("xlsx")}>
                <FileSpreadsheet />
                Download Excel
              </button>
              <button disabled={disabled} onClick={() => build("pdf")}>
                <Printer />
                Print / Save PDF
              </button>
            </>
          )}
          {status && <small role="status">Preparing report…</small>}
        </div>
      </section>
      {rows && (
        <section className="panel stack report-preview">
          <div className="bar">
            <h2>{title}</h2>
            <small>
              {data.family.name} · {date(new Date().toISOString())}
            </small>
          </div>
          {section && <strong>{section}</strong>}
          {rows.length === 1 ? (
            <p>No records to export.</p>
          ) : (
            <div className="report-scroll">
              <table>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      {!r.length ? (
                        <td colSpan={7} />
                      ) : (
                        r.map((v, j) =>
                          i === 0 ||
                          rows[i - 1]?.length === 0 ||
                          (op === "governance" && i === 3) ? (
                            <th key={j}>{v}</th>
                          ) : (
                            <td key={j}>{v}</td>
                          ),
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
