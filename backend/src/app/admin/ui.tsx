"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Network, Eye, EyeOff, X } from "lucide-react";
import type { Workspace, Member } from "@/lib/registry";
export const Notice = createContext("");
export const url = "/api/v1/admin";
export const fileUrl = (id: string) => url + "?file=" + id;
export type Result = {
  ok?: boolean;
  secret?: string;
  reference?: string;
  id?: string;
  rows?: string[][];
  challenge?: boolean;
};
export type Controls = {
  relatives: (
    id: string,
    mode: "add" | "manage",
    reveal?: (member: string, via?: string[]) => void,
  ) => void;
  data: Workspace;
  go: (v: string) => void;
  run: (
    b: Record<string, unknown>,
    destination?: string,
  ) => Promise<Result | undefined>;
  busy: boolean;
  fail: (m: string) => void;
};
export async function api(b?: Record<string, unknown>) {
  const res = await fetch(
    url,
    b
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(b),
        }
      : { cache: "no-store" },
  );
  if (res.ok && b?.format === "xlsx") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([await res.arrayBuffer()], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    a.download =
      b.op === "network"
        ? "professional-directory.xlsx"
        : b.op === "events"
          ? "event-attendance.xlsx"
          : b.op === "welfare"
            ? "welfare-statement.xlsx"
            : b.result
              ? "election-results.xlsx"
              : "family-registry.xlsx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    return {};
  }
  const value = await res.json();
  if (!res.ok) {
    if (res.status === 401) location.reload();
    throw new Error(value.error);
  }
  return value;
}
export function Brand({ data }: { data?: Workspace }) {
  return (
    <div className="brand">
      {data?.family.logo ? (
        <span
          className="mark"
          style={{ backgroundImage: "url(" + data.family.logo + ")" }}
        />
      ) : (
        <span className="mark">
          <Network size={23} />
        </span>
      )}
      {data?.family.name || "TiwanaConnect"}
    </div>
  );
}
export function Password({
  label = "Password",
  field = "password",
  minimum = 12,
  optional = false,
  current = false,
}: {
  label?: string;
  field?: string;
  minimum?: number;
  optional?: boolean;
  current?: boolean;
}) {
  const [show, set] = useState(false);
  return (
    <label>
      {label}
      <span className="password">
        <input
          type={show ? "text" : "password"}
          name={field}
          required={!optional}
          autoComplete={current ? "current-password" : "new-password"}
          minLength={current ? 1 : minimum}
          maxLength={128}
          placeholder={
            current ? "Enter password" : "At least " + minimum + " characters"
          }
        />
        <button
          type="button"
          className="icon"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export function Username({
  value = "",
  onEdit,
}: {
  value?: string;
  onEdit?: (value: string) => void;
}) {
  return (
    <label>
      Username
      <input
        defaultValue={value}
        onChange={(e) => onEdit?.(e.target.value)}
        name="username"
        required
        autoCapitalize="none"
        autoComplete="username"
        minLength={3}
        maxLength={50}
        placeholder="Enter username"
      />
    </label>
  );
}
export function Code() {
  return (
    <label>
      Authenticator code
      <input
        name="code"
        required
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        inputMode="numeric"
        maxLength={6}
      />
    </label>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const error = useContext(Notice);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="bar">
        <h2>{title}</h2>
        <button
          className="icon"
          type="button"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
      <div role="alert" className="danger">
        {error}
      </div>
    </dialog>
  );
}
export function Avatar({ p }: { p: Member }) {
  const photo = p.files.find((f) => f.photo);
  return (
    <span
      aria-hidden
      className="avatar"
      style={photo ? { backgroundImage: "url(" + fileUrl(photo.id) + ")" } : {}}
    >
      {!photo &&
        p.name
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x[0])
          .join("")}
    </span>
  );
}
export const can = (data: Workspace, right: string) =>
  !data.family.disabled.includes(right) &&
  (data.me.owner || data.me.rights.includes(right));
export function Title({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="bar heading">
      <h1>{title}</h1>
      <div className="row">{children}</div>
    </div>
  );
}
export function readFile(file: File, max = 2097152): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > max) {
      reject(
        new Error(
          "Choose a file under " + (max === 2097152 ? "2 MB." : "140 KB."),
        ),
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}
export const form = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));
export function Checks({
  options,
  values,
  set,
}: {
  options: readonly string[];
  values: string[];
  set: (x: string[]) => void;
}) {
  return (
    <div className="row">
      {options.map((v) => (
        <label className="check" key={v}>
          <input
            type="checkbox"
            checked={values.includes(v)}
            onChange={(e) =>
              set(
                e.target.checked
                  ? [...values, v]
                  : values.filter((x) => x !== v),
              )
            }
          />
          {v}
        </label>
      ))}
    </div>
  );
}

export function DateField({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  const [mode, M] = useState(
    value.length === 4 ? "Approximate year" : value ? "Exact date" : "Unknown",
  );
  return (
    <div className="stack tight">
      <label>
        {label}
        <select
          value={mode}
          onChange={(e) => {
            M(e.target.value);
            set("");
          }}
        >
          {["Unknown", "Approximate year", "Exact date"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {mode !== "Unknown" && (
        <input
          aria-label={label + " " + mode}
          required
          type={mode === "Exact date" ? "date" : "number"}
          min={mode === "Exact date" ? "1000-01-01" : "1000"}
          max={new Date()
            .toISOString()
            .slice(0, mode === "Exact date" ? 10 : 4)}
          placeholder="YYYY"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </div>
  );
}
