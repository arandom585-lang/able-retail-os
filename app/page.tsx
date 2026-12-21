"use client";
import { useState, useEffect } from "react";
import {
  Sparkles,
  PanelLeft,
  Search,
  Moon,
  Bell,
  ChevronDown,
  LayoutDashboard,
  Boxes,
  Users,
  Wallet,
  Building2,
  ChartNoAxesCombined,
  ClipboardCheck,
  X,
  ArrowUp,
  Store,
  RefreshCw,
  Receipt,
} from "lucide-react";
import { modules, groups, Data, Row } from "../lib/catalog";
import type { User } from "../lib/server";
import { report } from "../lib/report";
import { Records, csv, label } from "../components/records";
import { Dashboard } from "../components/dashboard";
import { Button } from "../components/button";
type State = { user: User; data: Data; today: string; provider: string };
type Answer = {
  question: string;
  title: string;
  provider: string;
  source: string;
  range: string;
  rows: Row[];
};
const icons = [Boxes, Users, Wallet, Receipt, Building2];
const titles: Record<string, string> = {
  home: "Store overview",
  reports: "Management report",
  queue: "Approval queue",
  ai: "ABLE AI Store Assistant",
};
async function api(body?: unknown) {
  const res = await fetch(
    "/api",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
const brand = (
  <div className="brand">
    ABLE <span>Retail OS</span>
  </div>
);
export default function Home() {
  const [demo, setDemo] = useState(false);
  function update(value: State | null | { demo: true }) {
    if (value && "demo" in value) {
      setDemo(true);
      setState(null);
    } else {
      setState(value);
      if (value) setDemo(value.user.demo);
    }
  }
  const [state, setState] = useState<State | null>(),
    [page, select] = useState("home"),
    [group, expand] = useState(""),
    [dark, theme] = useState(false),
    [hide, toggle] = useState(false),
    [panel, chat] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [q, search] = useState(""),
    [filter, initial] = useState(""),
    [history, answer] = useState<Answer[]>([]);
  useEffect(() => {
    api()
      .then(update)
      .catch(() => warn("Database unavailable. Reload to retry."));
  }, []);
  useEffect(() => {
    const route = () => select(location.hash.slice(1) || "home");
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  function go(t: string, s = "") {
    window.history.pushState(null, "", "#" + t);
    select(t);
    initial(s);
    search("");
    warn("");
    if (innerWidth < 800) toggle(false);
    if (t === "ai") chat(false);
  }
  async function run(body?: Record<string, unknown>) {
    if (busy) return false;
    wait(true);
    warn("");
    try {
      if (body?.op === "ask") {
        const result = await api(body);
        answer([{ ...result, question: body.question }, ...history]);
        return true;
      }
      if (body) await api(body);
      if (body?.op === "logout") {
        go("home");
        answer([]);
        chat(false);
        expand("");
      }
      update(await api());
      return true;
    } catch (e) {
      warn(e instanceof Error ? e.message : "Request failed");
      return false;
    } finally {
      wait(false);
    }
  }
  const toast = error ? (
    <button className="toast" onClick={() => warn("")}>
      {error} ×
    </button>
  ) : busy ? (
    <div className="toast">Working…</div>
  ) : null;
  if (state === undefined)
    return <main className="p-10">{error || "Opening workspace…"}</main>;
  if (!state)
    return (
      <div className="login">
        <div>
          {brand}
          <h1>Store operations</h1>
          <p>Inventory, people and performance in one workspace.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({
              op: "login",
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
          }}
        >
          <small>ABLE SOFTWARE &nbsp; / &nbsp; DEMO</small>
          <h2>{demo ? "Explore ABLE Retail OS" : "Sign in"}</h2>
          <p>Zudio Nagercoil Demo · Fictional workspace</p>
          <label>
            {demo ? "Demo role" : "Account"}
            <select name="login">
              {(demo
                ? ["manager", "hr", "inventory", "finance", "employee"]
                : [
                    "manager",
                    "owner",
                    "admin",
                    "hr",
                    "inventory",
                    "finance",
                    "employee",
                  ]
              ).map((x) => (
                <option key={x} value={x}>
                  {demo
                    ? (
                        {
                          manager: "Store Manager",
                          hr: "HR Manager",
                          inventory: "Inventory Manager",
                          finance: "Finance Manager",
                          employee: "Employee",
                        } as Record<string, string>
                      )[x]
                    : x}
                </option>
              ))}
            </select>
          </label>
          {demo ? (
            <p>Read-only access · 30-minute session</p>
          ) : (
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
          )}
          <Button disabled={busy}>
            {demo ? "Explore Demo" : "Open workspace"}
          </Button>
          <p>
            Independent demonstration by Able Software. Not an official Zudio
            product.
          </p>
        </form>
        {toast}
      </div>
    );
  const { data: d, user: u, today } = state;
  const t =
    u.tables.includes(page) ||
    page === "ai" ||
    (!u.own && ["reports", "queue"].includes(page))
      ? page
      : u.own
        ? "task"
        : "home";
  const stats = report(d, today);
  const nav = (key: string, icon?: React.ReactNode) => (
    <button
      key={key}
      className={t === key ? "active" : ""}
      onClick={() => go(key)}
    >
      {icon}
      {titles[key] || modules[key]?.split("|")[1]}
    </button>
  );
  const assistant = (
    <div className="assistant">
      <h3>
        <Sparkles size={18} /> ABLE AI Store Assistant
      </h3>
      <small>
        {state.provider === "offline"
          ? "Offline demo"
          : state.provider + " · live routing"}{" "}
        · Read only
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          run({ op: "ask", question: new FormData(f).get("question") });
          f.reset();
        }}
      >
        <input
          name="question"
          required
          placeholder="Ask in English or Tamil…"
        />
        <Button>
          <ArrowUp size={16} />
        </Button>
      </form>
      {[
        "Summarize today",
        "Low stock",
        "Absent today",
        "Pending tasks",
        "மாத சம்பளம்",
      ].map((question) => (
        <button key={question} onClick={() => run({ op: "ask", question })}>
          {question}
        </button>
      ))}
      {history.map((a, i) => (
        <article key={i}>
          <p>{a.question}</p>
          <h3>
            {a.title} {a.source && " · " + a.rows.length}
          </h3>
          <small>
            {a.provider} · {a.source} · {a.range}
          </small>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {Object.keys(a.rows[0] || {}).map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {a.rows.map((r, j) => (
                  <tr key={j}>
                    {Object.entries(r).map(([k, v]) => (
                      <td key={k}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ))}
    </div>
  );
  return (
    <div className={(dark ? "dark " : "") + (hide ? "hide " : "") + "shell"}>
      <aside>
        {brand}
        <small>WORKSPACE</small>
        {!u.own && nav("home", <LayoutDashboard />)}
        {Object.entries(groups).map(([k, v], i) => {
          const children = u.tables.filter((s) =>
              modules[s].startsWith(k + "|"),
            ),
            Icon = icons[i];
          return children.length ? (
            <div key={k}>
              <button onClick={() => expand(group === k ? "" : k)}>
                <Icon />
                {v}
                <ChevronDown className="ml-auto" />
              </button>
              {group === k && (
                <div className="sub">{children.map((s) => nav(s))}</div>
              )}
            </div>
          ) : null;
        })}
        <small>MANAGEMENT</small>
        {!u.own && nav("queue", <ClipboardCheck />)}
        {!u.own && nav("reports", <ChartNoAxesCombined />)}
        {nav("ai", <Sparkles />)}
        <small>BY ABLE SOFTWARE</small>
      </aside>
      <div className="workspace">
        <header>
          <button aria-label="Toggle sidebar" onClick={() => toggle(!hide)}>
            <PanelLeft />
          </button>
          <Store />
          <select aria-label="Branch">
            <option>{u.workspace}</option>
          </select>
          <div className="search">
            <Search />
            <input
              placeholder="Search records"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {q && (
              <section>
                {u.tables
                  .flatMap((s) =>
                    d[s]
                      .filter((r) =>
                        Object.values(r)
                          .join(" ")
                          .toLowerCase()
                          .includes(q.toLowerCase()),
                      )
                      .slice(0, 3)
                      .map((r) => (
                        <button
                          key={s + r.id}
                          onClick={() => go(s, "#" + r.id)}
                        >
                          {modules[s].split("|")[1]} · {label(r)}
                        </button>
                      )),
                  )
                  .slice(0, 10)}
                <small>End of results</small>
              </section>
            )}
          </div>
          <button title="Refresh" onClick={() => run()}>
            <RefreshCw />
          </button>
          <button title="Theme" onClick={() => theme(!dark)}>
            <Moon />
          </button>
          {d.notification && (
            <button title="Notifications" onClick={() => go("notification")}>
              <Bell />
            </button>
          )}
          <details>
            <summary>{u.login.slice(0, 2).toUpperCase()}</summary>
            <section>
              <p>{u.role}</p>
              <button onClick={() => run({ op: "logout" })}>
                Sign out / switch role
              </button>
            </section>
          </details>
        </header>
        <main>
          <small>
            {u.demo ? "READ-ONLY · " : ""}FICTIONAL DEMO &nbsp; / &nbsp;{" "}
            {new Date(today).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </small>
          <div className="heading">
            <h2>{titles[t] || modules[t]?.split("|")[1]}</h2>
            {t === "reports" ? (
              <>
                <button
                  onClick={() =>
                    csv(
                      Object.entries(stats.metrics).map(([metric, value]) => ({
                        metric,
                        value,
                        today,
                      })),
                      "management",
                    )
                  }
                >
                  Export CSV
                </button>
                <button onClick={() => window.print()}>Print / PDF</button>
              </>
            ) : (
              t !== "ai" && (
                <Button onClick={() => chat(!panel)}>
                  <Sparkles size={16} />
                  Ask ABLE AI
                </Button>
              )
            )}
          </div>
          {t === "home" || t === "reports" ? (
            <Dashboard data={d} today={today} go={go} full={t === "reports"} />
          ) : t === "ai" ? (
            assistant
          ) : t === "queue" ? (
            <section>
              {stats.pending.map((x) => (
                <button
                  className="block w-full"
                  key={x.entity + x.id}
                  onClick={() => go(x.entity, "#" + x.id)}
                >
                  {modules[x.entity].split("|")[1]} #{x.id} · Review →
                </button>
              ))}
              {!stats.pending.length && <p>Nothing pending</p>}
            </section>
          ) : (
            <Records
              key={t + filter}
              t={t}
              d={d}
              today={today}
              readonly={u.demo}
              own={u.own}
              initial={filter}
              save={(payload) => run({ op: "write", payload })}
            />
          )}
          <p className="mt-8">
            Independent demonstration · All records fictional · No affiliation
            with Zudio
          </p>
        </main>
      </div>
      {panel && (
        <div className="drawer">
          <button className="float-right" onClick={() => chat(false)}>
            <X />
          </button>
          {assistant}
        </div>
      )}
      {toast}
    </div>
  );
}
