import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Users,
  Boxes,
  Wallet,
  ClipboardCheck,
  ArrowUpRight,
} from "lucide-react";
import { Data, modules, inr, Row } from "../lib/catalog";
import { report, sum } from "../lib/report";
export function Dashboard({
  data: d,
  today,
  go,
  full,
}: {
  data: Data;
  today: string;
  go: (t: string) => void;
  full: boolean;
}) {
  const r = report(d, today);
  const chart = (title: string, rows: Row[], key: string, line = false) => (
    <article key={key}>
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={200}>
        {line ? (
          <AreaChart data={rows}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" />
            <YAxis width={35} domain={["auto", "auto"]} />
            <Tooltip />
            <Area
              dataKey={key}
              type="monotone"
              stroke="var(--ink)"
              strokeWidth={2}
              fill="var(--muted)"
              fillOpacity={0.15}
            />
          </AreaChart>
        ) : (
          <BarChart data={rows}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" interval={0} />
            <Tooltip />
            <Bar dataKey={key} fill="var(--ink)" radius={[3, 3, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </article>
  );
  const main = [
    "Inventory units",
    "Present today",
    "Monthly payroll",
    "Pending approvals",
  ];
  const icons = [Boxes, Users, Wallet, ClipboardCheck];
  const links = ["balance", "attendance", "payroll", "queue"];
  return (
    <>
      <div className="kpis">
        {main.map((name, i) => {
          const Icon = icons[i];
          return (
            name in r.metrics && (
              <article key={name} onClick={() => go(links[i])}>
                <div className="flex justify-between">
                  <Icon size={19} />
                  <ArrowUpRight size={16} />
                </div>
                <p>{name}</p>
                <strong>{r.metrics[name].toLocaleString("en-IN")}</strong>
                <small>
                  {
                    [
                      r.metrics["Inventory value"] + " at cost",
                      r.metrics.Employees + " active employees",
                      r.payroll.length + " salary records",
                      "Awaiting review",
                    ][i]
                  }
                </small>
              </article>
            )
          );
        })}
      </div>
      <div className="charts">
        {d.movement &&
          chart("Stock movement · 14 days", r.trend, "units", true)}
        {d.balance && chart("Inventory by department", r.departments, "units")}
        <article>
          <h3>Management alerts</h3>
          {[
            ["Low stock", "balance"],
            ["Out of stock", "balance"],
            ["Damaged units", "incident"],
            ["Missing units", "movement"],
            ["Absent today", "attendance"],
            ["On leave", "absence"],
            ["Pending orders", "purchase"],
            ["Monthly expenses", "expense"],
          ].map(
            ([k, t]) =>
              k in r.metrics && (
                <button key={k} onClick={() => go(t)}>
                  {k}
                  <b>{r.metrics[k]}</b>
                </button>
              ),
          )}
        </article>
        <article>
          <h3>Approval queue</h3>
          {Object.keys(d).map((t) => {
            const n = r.pending.filter((x) => x.entity === t).length;
            return n ? (
              <button key={t} onClick={() => go(t)}>
                {modules[t].split("|")[1]}
                <b>{n}</b>
              </button>
            ) : null;
          })}
          {!r.pending.length && <p>All caught up</p>}
        </article>
        {d.attendance &&
          chart("Attendance · 14 days", r.trend, "present", true)}
        {d.employee && chart("Staff by department", r.departments, "staff")}
        {d.expense && chart("Operating expenses · ₹", r.monthly, "expenses")}
        {d.payroll && chart("Payroll composition · ₹", r.split, "pay")}
        {d.audit && (
          <article>
            <h3>Recent activity</h3>
            {d.audit.slice(0, 6).map((a) => (
              <p key={a.id}>
                {a.action} · {String(a.created).slice(0, 16).replace("T", " ")}
              </p>
            ))}
          </article>
        )}
        {d.complaint && (
          <article>
            <h3>Customer satisfaction</h3>
            <strong>
              {d.complaint.length
                ? (sum(d.complaint, "rating") / d.complaint.length).toFixed(1) +
                  " / 5"
                : "—"}
            </strong>
            <p>{d.complaint.length} responses</p>
          </article>
        )}
        {full && d.supplier && (
          <article>
            <h3>Supplier performance</h3>
            {d.supplier.map((s) => {
              const orders = d.purchase.filter((p) => p.supplier === s.id);
              return (
                <p key={s.id}>
                  {s.name} ·{" "}
                  {orders.filter((p) => p.status === "Delivered").length} of{" "}
                  {orders.length} delivered
                </p>
              );
            })}
          </article>
        )}
        {full && d.balance && (
          <article>
            <h3>Inventory valuation</h3>
            {r.departments.map((x) => (
              <p key={x.name}>
                {x.name} · {inr(x.value)}
              </p>
            ))}
          </article>
        )}
      </div>
    </>
  );
}
