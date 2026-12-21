import { Data, Row, inr } from "./catalog";
export const sum = (rows: Row[], key: string) =>
  rows.reduce((n, r) => n + Number(r[key]), 0);
export function report(d: Data, today: string) {
  const month = today.slice(0, 7);
  const att = (d.attendance || []).filter((r) => r.day === today);
  const by = (rows: Row[], s: string) =>
    rows.filter((r) => r.status === s).length;
  const payroll = (d.payroll || []).filter(
    (r) => r.month === month && r.status !== "Rejected",
  );
  const expenses = (d.expense || []).filter(
    (r) => String(r.day).startsWith(month) && r.status !== "Rejected",
  );
  const stock = (d.balance || []).map((b) => {
    const v = d.variant.find((v) => v.id === b.variant)!;
    const p = d.product.find((p) => p.id === v.product)!;
    return {
      ...b,
      sku: v.sku,
      name: p.name,
      department: p.department,
      quantity: Number(b.quantity),
      value: Number(b.quantity) * Number(v.cost),
      low: +(Number(b.quantity) <= Number(v.minimum)),
    };
  });
  const pending = Object.entries(d).flatMap(([entity, rows]) =>
    rows
      .filter((r) => r.status === "Pending" || r.status === "Review")
      .map((r) => ({ entity, id: r.id })),
  );
  const metrics: Record<string, string | number> = {};
  if (d.employee)
    Object.assign(metrics, {
      Employees: d.employee.filter((r) => r.status === "Active").length,
      "Present today": by(att, "Present") + by(att, "Half-day"),
      "Absent today": by(att, "Absent"),
      "On leave": by(att, "Leave"),
    });
  if (d.balance)
    Object.assign(metrics, {
      "Inventory units": sum(stock, "quantity"),
      "Inventory value": inr(sum(stock, "value")),
      "Low stock": stock.filter((x) => x.low && x.quantity).length,
      "Out of stock": stock.filter((x) => !x.quantity).length,
      "Pending orders": by(d.purchase, "Pending"),
      "Damaged units": -sum(
        d.movement.filter((r) => r.kind === "Damaged"),
        "delta",
      ),
      "Missing units": -sum(
        d.movement.filter((r) => r.kind === "Missing"),
        "delta",
      ),
    });
  if (d.payroll) metrics["Monthly payroll"] = inr(sum(payroll, "net"));
  if (d.expense) metrics["Monthly expenses"] = inr(sum(expenses, "amount"));
  metrics["Pending approvals"] = pending.length;
  const departments = (d.department || []).map((r) => ({
    name: r.name,
    units: sum(
      stock.filter((x) => x.department === r.id),
      "quantity",
    ),
    staff: d.employee?.filter((e) => e.department === r.id).length || 0,
    value: sum(
      stock.filter((x) => x.department === r.id),
      "value",
    ),
  }));
  const days = Array.from({ length: 14 }, (_, i) =>
    new Date(Date.parse(today) - (13 - i) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  const trend = days.map((day) => ({
    name: day.slice(8),
    units: (d.movement || []).reduce(
      (n, r) => n + (day === r.day ? Math.abs(Number(r.delta)) : 0),
      0,
    ),
    present: by(
      (d.attendance || []).filter((r) => r.day === day),
      "Present",
    ),
  }));
  const monthly = [
    ...new Set((d.expense || []).map((r) => String(r.day).slice(0, 7))),
  ]
    .sort()
    .map((name) => ({
      name: name.slice(5),
      expenses:
        sum(
          d.expense.filter(
            (r) => String(r.day).startsWith(name) && r.status !== "Rejected",
          ),
          "amount",
        ) / 100,
    }));
  const split = ["basic", "allowances", "overtime", "bonus", "incentive"].map(
    (name) => ({ name, pay: sum(payroll, name) / 100 }),
  );
  return {
    metrics,
    stock,
    pending,
    departments,
    trend,
    monthly,
    split,
    payroll,
    expenses,
    att,
  };
}
