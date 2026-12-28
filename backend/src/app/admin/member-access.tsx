"use client";
import { useState, useEffect, useRef } from "react";
import { Check, Copy, Eye, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import type { Member } from "@/lib/registry";
import { suggestedUsername, newPassword } from "@/lib/registry-tools";
import { Modal } from "./ui";

export function AccountFields({
  name,
  people,
  reset = false,
}: {
  name: string;
  people: Member[];
  reset?: boolean;
}) {
  const [username, edit] = useState<string>(),
    [password, change] = useState(newPassword),
    [show, reveal] = useState(false);
  const label = reset ? "New password" : "Initial password";
  return (
    <div className="stack tight access-fields">
      {!reset && (
        <label>
          Username
          <input
            name="username"
            required
            value={username ?? suggestedUsername(name, people)}
            onChange={(e) => edit(e.target.value.toLowerCase())}
            minLength={3}
            maxLength={50}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
      )}
      <label>
        {label}
        <span className="password">
          <input
            aria-label={label}
            name="password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => change(e.target.value)}
            minLength={12}
            maxLength={128}
            spellCheck={false}
          />
          <button
            className="icon"
            type="button"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => reveal(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </span>
      </label>
      <div className="bar">
        <small>Copy sign-in details after saving.</small>
        <button
          type="button"
          className="link"
          onClick={() => change(newPassword())}
        >
          <RefreshCw />
          Generate another
        </button>
      </div>
    </div>
  );
}

export function AccessToggle({
  name,
  people,
  enabled,
  set,
}: {
  name: string;
  people: Member[];
  enabled: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <div className="stack tight">
      <label className="access-toggle">
        <span>Create a sign-in account</span>
        <input
          role="switch"
          type="checkbox"
          checked={enabled}
          onChange={(e) => set(e.target.checked)}
        />
      </label>
      {enabled && <AccountFields name={name} people={people} />}
    </div>
  );
}

export type CreatedLogin = {
  username: string;
  password: string;
  name: string;
  reset?: boolean;
};
export function LoginReceipt({
  login,
  close,
}: {
  login: CreatedLogin;
  close: () => void;
}) {
  const [copied, report] = useState(""),
    [show, view] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const details =
    "Username: " + login.username + "\nPassword: " + login.password;
  useEffect(() => {
    const hide = () => view(false);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(details);
      report("Copied. Share privately with the member.");
    } catch {
      view(true);
      report("Select and copy both lines below.");
      requestAnimationFrame(() => input.current?.select());
    }
  }
  return (
    <Modal
      title={login.reset ? "Password reset" : "Account created"}
      close={close}
    >
      <div className="stack">
        <div className="row">
          <ShieldCheck />
          <strong>{login.name}</strong>
        </div>
        <p>
          Copy these details now. You can reset the password later, but you
          can’t view it again here.
        </p>
        <div className="notice">
          <div className="bar">
            <strong>Sign-in details</strong>
            <button className="link" type="button" onClick={() => view(!show)}>
              {show ? <EyeOff /> : <Eye />}
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {show ? (
            <textarea
              ref={input}
              aria-label="Sign-in details"
              rows={3}
              readOnly
              value={details}
              onFocus={(e) => e.currentTarget.select()}
            />
          ) : (
            <>
              <span>Username · {login.username}</span>
              <span>Password · ••••••••••••</span>
            </>
          )}
        </div>
        <button className="primary" onClick={copy}>
          {copied.startsWith("Copied") ? <Check /> : <Copy />}Copy username and
          password
        </button>
        {copied && <small role="status">{copied}</small>}
        <button onClick={close}>Done</button>
      </div>
    </Modal>
  );
}
