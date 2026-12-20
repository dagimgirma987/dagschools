"use client";
import { useState, useEffect, useRef } from "react";
import {
  UsersRound,
  Presentation,
  Landmark,
  ShieldCheck,
  Download,
  CircleHelp,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  X,
  Send,
  Check,
  LogOut,
} from "lucide-react";
import Workspace from "./workspace";
const roles = [
  ["Parent", UsersRound],
  ["Teacher", Presentation],
  ["Director", Landmark],
  ["Admin", ShieldCheck],
] as const;
function Campus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (
      !matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)")
        .matches
    )
      return;
    function move(e: PointerEvent) {
      el.style.setProperty("--y", `${(e.clientX / innerWidth - 0.5) * 13}deg`);
      el.style.setProperty("--x", `${(0.5 - e.clientY / innerHeight) * 10}deg`);
    }
    function scroll() {
      el.style.setProperty("--s", `${Math.min(scrollY * 0.12, 26)}px`);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("scroll", scroll);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  return (
    <section className="hero">
      <h1>
        Your school,
        <br />
        <em>connected.</em>
      </h1>
      <div ref={ref} className="scene" aria-hidden>
        <div className="orbit" />
        <img src="/campus.webp" alt="" />
        <svg className="path" viewBox="0 0 180 120">
          <path
            d="M4 114 Q117 90 77 61 C42 40 34 103 91 71 Q108 61 134 33"
            stroke="#ffda5f"
            strokeWidth="1.5"
            strokeDasharray="5 6"
            fill="none"
          />
        </svg>
        <Send className="plane" size={42} fill="#ffce25" strokeWidth={1.3} />
        <b>✦</b>
        <b>✦</b>
        <b>✦</b>
        <b>✦</b>
      </div>
    </section>
  );
}
function Login({ call, busy }: any) {
  const [role, R] = useState("Parent"),
    [mode, M] = useState("login"),
    [show, S] = useState(false),
    [verify, V] = useState(""),
    [extra, E] = useState(false);
  const admin = role === "Admin",
    login = mode === "login";
  function change(m: string) {
    M(m);
    V("");
    S(false);
    E(false);
  }
  return (
    <main className="landing">
      <Campus />
      <section className="card login">
        <h2>
          {verify
            ? "Verify your account"
            : login
              ? "Welcome back"
              : mode === "reset"
                ? "Reset password"
                : "Activate account"}
        </h2>
        <p>
          {verify ||
            (login
              ? "Select your role to sign in to DagSchools."
              : "Use the school name and email registered for you.")}
        </p>
        <div className="roles">
          {roles.map(
            ([name, Icon]) =>
              (name !== "Admin" || login) && (
                <button
                  type="button"
                  aria-pressed={role === name}
                  className={role === name ? "selected" : ""}
                  key={name}
                  onClick={() => {
                    R(name);
                    change(mode);
                  }}
                >
                  <Icon size={28} strokeWidth={1.8} />
                  {name}
                  {role === name && (
                    <i>
                      <Check size={10} strokeWidth={4} />
                    </i>
                  )}
                </button>
              ),
          )}
        </div>
        <form
          key={role + mode}
          onSubmit={async (e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            const res = await call({ action: mode, role, ...body });
            if (res?.specific) {
              E(true);
              return;
            }
            if (res?.verify) V(res.verify);
          }}
        >
          <div hidden={!!verify}>
            {!admin && (!login || extra) && (
              <label>
                School name
                <input
                  required
                  name="school"
                  placeholder="Registered school name"
                />
              </label>
            )}
            {!admin && (
              <label>
                Email address
                <div className="field">
                  <Mail />
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="Enter your email"
                    autoComplete="email"
                  />
                </div>
              </label>
            )}
            <label>
              {login ? "Password" : "New password"}
              <div className="field">
                <LockKeyhole />
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  minLength={login ? 1 : 8}
                  placeholder={
                    login ? "Enter your password" : "At least 8 characters"
                  }
                  autoComplete={login ? "current-password" : "new-password"}
                />
                <button
                  className="bare"
                  aria-label={show ? "Hide password" : "Show password"}
                  type="button"
                  onClick={() => S(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            <div className="row options">
              <label className="tick">
                <input type="checkbox" defaultChecked name="remember" />
                Remember me
              </label>
              {login && !admin && (
                <button
                  type="button"
                  className="link"
                  onClick={() => change("reset")}
                >
                  Forgot password?
                </button>
              )}
            </div>
          </div>
          {verify && (
            <label>
              Verification code
              <input
                name="code"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
              />
            </label>
          )}
          <button disabled={busy} className="primary wide">
            {busy
              ? "Please wait…"
              : login
                ? "Sign in"
                : verify
                  ? "Verify and sign in"
                  : "Request verification code"}
            <ArrowRight size={20} />
          </button>
        </form>
        {!admin && (
          <div className="join">
            {login ? "First time here? " : ""}
            <button
              className="link"
              onClick={() => change(login ? "activate" : "login")}
            >
              {login ? "Activate account" : "Back to sign in"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
export default function Page() {
  const [data, D] = useState<any>(null),
    [note, N] = useState(""),
    [busy, B] = useState(false),
    [dialog, H] = useState(""),
    [offline, O] = useState(false);
  const install = useRef<any>(null),
    timer = useRef<any>(null),
    seq = useRef(0);
  function notify(s: string) {
    N(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => N(""), 5500);
  }
  async function call(b: any, quiet = false): Promise<any> {
    const n = ++seq.current;
    if (!quiet) B(true);
    try {
      const r = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(b),
      });
      const x = await r.json();
      O(false);
      if (x.specific) {
        notify("Enter your school name to continue.");
        return x;
      }
      if (x.error) {
        notify(x.error);
        return;
      }
      if (x.ok) {
        const next = await call({ action: "get" });
        if (next?.signedOut)
          notify("Open DagSchools in its own tab and allow cookies.");
        return next;
      }
      if (n === seq.current) {
        if (x.me) D(x);
        if (x.signedOut) D(null);
      }
      if (!quiet && x.me && b.action !== "get") notify("Changes saved");
      return x;
    } catch {
      O(true);
      if (!quiet) notify("Not saved. Check your connection and retry.");
    } finally {
      if (!quiet) B(false);
    }
  }
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const prompt = (e: Event) => {
      e.preventDefault();
      install.current = e;
    };
    function reload() {
      call({ action: "get" }, true);
    }
    function off() {
      O(true);
    }
    reload();
    window.addEventListener("online", reload);
    window.addEventListener("offline", off);
    window.addEventListener("beforeinstallprompt", prompt);
    return () => {
      window.removeEventListener("online", reload);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", prompt);
    };
  }, []);
  useEffect(() => {
    if (data && !busy) {
      const t = setInterval(() => {
        if (!document.hidden) call({ action: "get" }, true);
      }, 20000);
      return () => clearInterval(t);
    }
  }, [!!data, busy]);
  return (
    <div className={"shell " + (data ? "inside" : "")}>
      <link rel="manifest" href="/manifest.webmanifest" />
      <header className="row">
        <div className="brand">
          <img src="/logo.svg" alt="" />
          DagSchools
        </div>
        <nav>
          <button
            aria-label="Install app"
            className="install"
            onClick={() => {
              if (install.current) {
                install.current.prompt();
                install.current = null;
              } else H("Install app");
            }}
          >
            <Download /> <span>Install app</span>
          </button>
          <button
            aria-label="Help"
            className="bare help"
            onClick={() => H("Help")}
          >
            <CircleHelp /> <span>Help</span>
          </button>
          {data && (
            <button
              className="bare"
              aria-label="Sign out"
              onClick={() => call({ action: "logout" })}
            >
              <LogOut />
              <span>Sign out</span>
            </button>
          )}
        </nav>
      </header>
      {offline && (
        <div className="offline">
          Connection unavailable. Your session is retained.{" "}
          <button className="link" onClick={() => call({ action: "get" })}>
            Retry
          </button>
        </div>
      )}
      {data ? (
        <Workspace d={data} call={call} busy={busy} />
      ) : (
        <Login call={call} busy={busy} />
      )}
      <footer className="row">
        <span>© {new Date().getFullYear()} DagSchools</span>
        <span>
          <ShieldCheck size={16} /> Secure {data ? "session" : "sign-in"}
        </span>
      </footer>
      {note && (
        <button role="status" className="toast" onClick={() => N("")}>
          {note}
          <X size={17} />
        </button>
      )}
      {dialog && (
        <div className="overlay" onClick={() => H("")}>
          <section
            role="dialog"
            aria-modal
            className="card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>{dialog}</h2>
              <button
                autoFocus
                aria-label="Close"
                className="bare"
                onClick={() => H("")}
              >
                <X />
              </button>
            </div>
            {dialog === "Help" ? (
              <>
                <p>Choose your role and sign in. Admins use only a password.</p>
                <p>
                  New here? An admin registers the school director. Directors
                  register teachers and parents. Select Activate account and
                  enter the exact school name, registered email and a new
                  password.
                </p>
                <p>
                  For multiple schools, enter the school name when prompted. Use
                  Remember me only on a private device. Reconnect before saving
                  changes.
                </p>
              </>
            ) : (
              <>
                <p>
                  Open this site over HTTPS in your device’s browser, outside
                  any preview window.
                </p>
                <p>
                  Android or desktop: open Chrome or Edge’s menu and choose
                  Install DagSchools or Add to Home screen.
                </p>
                <p>
                  iPhone or iPad: in Safari, tap Share → Add to Home Screen →
                  Add.
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
