import { z } from "zod";
import { ask } from "./assistant";
import { Data, Row, modules, fields, editable } from "./catalog";
import { today, seed } from "./seed";
const key = "able.retail.fictional.v1",
  session = "able.retail.session.v1";
const user = {
  login: "owner",
  role: "Owner · Local demo",
  workspace: "Zudio Nagercoil Demo",
  own: false,
  tables: Object.keys(modules),
};
export type User = typeof user;
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function row(d: Data, t: string, id: Row[string]) {
  const r = d[t].find((x) => x.id === Number(id));
  check(r, "Select a valid " + t);
  return r;
}
function add(d: Data, t: string, v: Row) {
  const r = { ...v, id: 1 + d[t].reduce((n, x) => Math.max(n, +x.id), 0) };
  d[t].unshift(r);
  return r;
}
function payroll(d: Data, v: Row, status = "Review") {
  const month = v.month;
  let count = 0;
  for (const e of d.employee.filter((e) => e.status === "Active")) {
    const employee = e.id,
      old = d.payroll.find((p) => p.employee === employee && p.month === month);
    if (old && ["Approved", "Paid"].includes(String(old.status))) continue;
    const s = d.salary.find((x) => x.employee === employee);
    check(s, "Add a salary structure for " + e.name);
    const days = d.attendance.filter(
      (a) => a.employee === employee && String(a.day).startsWith(String(month)),
    );
    const basic = +s.basic,
      allowances =
        +s.housing + Number(s.travel) + Number(s.food) + Number(s.extra);
    const loss = Math.round(
      (basic *
        days.reduce(
          (n, a) =>
            n + (a.status === "Absent" ? 1 : a.status === "Half-day" ? 0.5 : 0),
          0,
        )) /
        30,
    );
    const overtime = Math.round(
      (days.reduce((n, a) => n + Number(a.overtime), 0) * Number(s.overtime)) /
        60,
    );
    const bonus = Number(v.bonus || 0),
      incentive = Number(v.incentive || 0),
      advance = Number(v.advance || 0),
      deductions = Number(v.deductions || 0),
      statutory = +s.statutory;
    const gross = basic + allowances + overtime + bonus + incentive,
      net = gross - loss - advance - deductions - statutory;
    check(net >= 0, "Deductions exceed pay");
    const data = {
      employee,
      month,
      basic,
      allowances,
      overtime,
      bonus,
      incentive,
      advance,
      deductions,
      statutory,
      loss,
      gross,
      net,
      status,
    };
    if (old) Object.assign(old, data);
    else add(d, "payroll", data);
    count++;
  }
  check(count, "No unlocked salary records");
}
function attendance(d: Data, v: Row) {
  const { employee, day, status } = v;
  const on = status === "Present" || status === "Half-day";
  const existing = d.attendance.find(
    (a) => a.employee === employee && a.day === day,
  );
  check(
    !existing || existing.status !== "Leave" || status === "Leave",
    "Already on leave",
  );
  const allocation = d.roster.find(
    (x) => x.employee === employee && x.day === day,
  );
  const shift = allocation
    ? row(d, "shift", allocation.shift)
    : { starts: "10:00", ends: "18:00" };
  const mins = (s: Row[string]) =>
    Number(String(s).slice(0, 2)) * 60 + Number(String(s).slice(3));
  const arrival = on ? v.arrival : "",
    departure = on ? v.departure : "";
  const hours = on ? (mins(departure) - mins(arrival)) / 60 : 0;
  check(hours >= 0, "Check arrival and departure");
  const values = {
    employee,
    day,
    status,
    arrival,
    departure,
    hours: hours.toFixed(2),
    late: on ? Math.max(0, mins(arrival) - mins(shift.starts)) : 0,
    early: on ? Math.max(0, mins(shift.ends) - mins(departure)) : 0,
    overtime: on ? Math.max(0, mins(departure) - mins(shift.ends)) : 0,
  };
  if (existing) Object.assign(existing, values);
  else add(d, "attendance", values);
}
function move(
  d: Data,
  variant: Row[string],
  kind: Row[string],
  units: number,
  reference: Row[string],
) {
  const b = d.balance.find((x) => x.variant === variant);
  check(b, "Unknown variant");
  const delta =
    kind === "Count"
      ? units - Number(b.quantity)
      : kind === "In" || kind === "Receipt"
        ? units
        : -units;
  check(+b.quantity + delta >= 0, "Insufficient stock");
  b.quantity = +b.quantity + delta;
  add(d, "movement", { variant, kind, delta, reference, day: today() });
}
const change = z.object({
  table: z.string(),
  action: z.string().default("save"),
  id: z.number().int().positive().optional(),
  values: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
});
function write(d: Data, input: unknown) {
  const { table: t, id, action, values } = change.parse(input);
  check(user.tables.includes(t), "Invalid module");
  const old = id ? row(d, t, id) : null;
  if (action === "save") {
    check(
      fields(t).length && (!id || editable.includes(t)),
      "Invalid operation",
    );
    const v: Row = {};
    for (const f of fields(t)) {
      const k = f.name,
        s = String(values[k] ?? "").trim();
      check((s || f.type === "?") && s.length <= 500, "Check " + k);
      if (f.type === "!" || f.type === "#" || f.ref) {
        check(
          (f.type === "!" ? /^\d{1,7}(\.\d{1,2})?$/ : /^\d{1,8}$/).test(s),
          "Invalid " + k,
        );
        v[k] = f.type === "!" ? Math.round(Number(s) * 100) : Number(s);
        if (f.ref) row(d, f.ref, v[k]);
      } else {
        if (f.options) check(f.options.includes(s), "Check " + k);
        if (f.type === "~" || f.type === "%")
          check(
            z.iso.date().safeParse(s + (f.type === "%" ? "-01" : "")).success,
            "Invalid date",
          );
        v[k] = s;
      }
    }
    if ("units" in v && v.kind !== "Count")
      check(+v.units > 0, "Units must be positive");
    if (t === "complaint")
      check(+v.rating >= 1 && +v.rating <= 5, "Rating must be 1–5");
    if (["roster", "absence", "salary"].includes(t))
      check(
        !d[t].some(
          (x) => x.id !== id && x.employee === v.employee && x.day === v.day,
        ),
        "Duplicate assignment or record",
      );
    if (t === "movement") move(d, v.variant, v.kind, +v.units, v.reference);
    else if (t === "attendance") attendance(d, v);
    else if (t === "payroll") payroll(d, v);
    else {
      if (t === "variant")
        check(
          !d.variant.some((x) => x.sku === v.sku && x.id !== id),
          "Duplicate SKU",
        );
      if (t === "receipt") {
        const l = row(d, "line", v.line),
          p = row(d, "purchase", l.purchase);
        check(
          ["Approved", "Partial"].includes(String(p.status)) &&
            +v.units <= +l.units - Number(l.received),
          "Check approval and outstanding units",
        );
      }
      if (
        [
          "incident",
          "requisition",
          "absence",
          "correction",
          "expense",
          "purchase",
          "receipt",
        ].includes(t)
      )
        v.status = "Pending";
      if (["task", "complaint"].includes(t) && !old) v.status = "Open";
      const { location, variant, units } = v;
      if (t === "variant") delete v.location;
      if (t === "purchase") {
        delete v.variant;
        delete v.units;
      }
      const saved: Row = old ? Object.assign(old, v) : add(d, t, v);
      if (t === "variant") {
        const b = d.balance.find((b) => b.variant === saved.id);
        if (b) b.location = location;
        else add(d, "balance", { variant: saved.id, quantity: 0, location });
      }
      if (t === "purchase")
        add(d, "line", { purchase: saved.id, variant, units, received: 0 });
      if (t === "employee")
        saved.remaining =
          +saved.entitlement -
          d.absence.filter(
            (a) =>
              a.employee === saved.id &&
              a.status === "Approved" &&
              String(a.day).startsWith(today().slice(0, 4)),
          ).length;
    }
  } else {
    check(old, "Record unavailable");
    if (
      ["Approve", "Reject"].includes(action) &&
      ["Pending", "Review"].includes(String(old.status))
    ) {
      if (action === "Approve") {
        if (t === "incident")
          move(d, old.variant, old.kind, +old.units, "Incident " + id);
        if (t === "receipt") {
          const l = row(d, "line", old.line),
            p = row(d, "purchase", l.purchase);
          check(
            ["Approved", "Partial"].includes(String(p.status)) &&
              +l.received + Number(old.units) <= +l.units,
            "Delivery exceeds order",
          );
          l.received = +l.received + Number(old.units);
          p.status = l.received === l.units ? "Delivered" : "Partial";
          move(d, l.variant, "Receipt", +old.units, "GRN " + id);
        }
        if (t === "absence") {
          const e = row(d, "employee", old.employee);
          check(+e.remaining > 0, "No leave remaining");
          e.remaining = +e.remaining - 1;
          attendance(d, { ...old, status: "Leave" });
        }
        if (t === "correction") attendance(d, { ...old, status: "Present" });
      }
      old.status = action === "Approve" ? "Approved" : "Rejected";
      add(d, "approval", {
        entity: t,
        record: old.id,
        account: 1,
        decision: old.status,
        created: new Date().toISOString(),
      });
    } else if (action === "Pay" && old.status === "Approved")
      old.status = "Paid";
    else if (action === "Complete" && old.status === "Open")
      old.status = "Completed";
    else if (action === "Verify" && old.status === "Completed")
      old.status = "Verified";
    else if (action === "Resolve" && old.status === "Open")
      old.status = "Resolved";
    else throw Error("Invalid transition");
  }
  add(d, "audit", {
    account: 1,
    action: action + " " + t + " " + (id || ""),
    created: new Date().toISOString(),
  });
}
function load(day: string): Data {
  const raw = localStorage.getItem(key);
  if (raw) return JSON.parse(raw);
  const data = seed(day);
  for (let i = 2; i >= 0; i--) {
    const first = new Date(day.slice(0, 7) + "-01");
    first.setUTCMonth(first.getUTCMonth() - i);
    payroll(
      data,
      { month: first.toISOString().slice(0, 7) },
      i ? "Paid" : "Review",
    );
  }
  localStorage.setItem(key, JSON.stringify(data));
  return data;
}
function snapshot() {
  if (sessionStorage.getItem(session) !== "owner") return null;
  const day = today();
  return { user, data: load(day), today: day, provider: "offline" };
}
export function localRequest(): Promise<ReturnType<typeof snapshot>>;
export function localRequest(
  body: Record<string, unknown>,
): Promise<ReturnType<typeof ask> | undefined>;
export async function localRequest(body?: Record<string, unknown>) {
  if (!body) return snapshot();
  if (body.op === "logout") {
    sessionStorage.removeItem(session);
    return;
  }
  if (body.op === "login" || body.op === "explore") {
    check(
      body.op === "explore" ||
        (body.login === "owner" && body.password === "demo123"),
      "Use Owner and demo123",
    );
    sessionStorage.setItem(session, "owner");
    return;
  }
  const state = snapshot();
  check(state, "Open the demo first");
  if (body.op === "ask") return ask(state.data, state.today, body.question);
  check(body.op === "write", "Unknown action");
  for (const operation of Array.isArray(body.payload)
    ? body.payload
    : [body.payload])
    write(state.data, operation);
  localStorage.setItem(key, JSON.stringify(state.data));
}
