import { check, Tx } from "./server";
import { Row } from "./catalog";
export const minutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export async function hours(tx: Tx, branch: number, v: Row) {
  const employee = +v.employee,
    day = String(v.day),
    status = String(v.status);
  const on = ["Present", "Half-day"].includes(status);
  const arrival = on ? String(v.arrival) : "",
    departure = on ? String(v.departure) : "";
  if (on)
    check(minutes(departure) >= minutes(arrival), "Departure before arrival");
  if (status !== "Leave")
    check(
      !(await tx.absence.count({
        where: { branch, employee, day, status: "Approved" },
      })),
      "Already on leave",
    );
  const roster = await tx.roster.findFirst({
    where: { branch, day, employee },
  });
  const shift = roster
    ? await tx.shift.findFirstOrThrow({ where: { id: roster.shift, branch } })
    : { starts: "10:00", ends: "18:00" };
  const data = {
    branch,
    employee,
    day,
    status,
    arrival,
    departure,
    late: on ? Math.max(0, minutes(arrival) - minutes(shift.starts)) : 0,
    early: on ? Math.max(0, minutes(shift.ends) - minutes(departure)) : 0,
    overtime: on ? Math.max(0, minutes(departure) - minutes(shift.ends)) : 0,
  };
  await tx.attendance.upsert({
    where: { employee_day: { employee, day } },
    create: data,
    update: data,
  });
}
export async function generate(tx: Tx, branch: number, v: Row) {
  const month = String(v.month);
  const p = await tx.period.upsert({
    where: { branch_month: { branch, month } },
    create: { branch, month },
    update: { month },
  });
  const staff = await tx.employee.findMany({
    where: { branch, status: "Active" },
  });
  const salary = await tx.salary.findMany({ where: { branch } });
  const days = await tx.attendance.findMany({
    where: { branch, day: { startsWith: month } },
  });
  const locked = await tx.payroll.findMany({
    where: { branch, period: p.id, status: { in: ["Approved", "Paid"] } },
  });
  let count = 0;
  for (const { id: employee } of staff) {
    if (locked.some((r) => r.employee === employee)) continue;
    const s = salary.find((x) => x.employee === employee);
    check(s, "Add salary structure for employee " + employee);
    const { basic, statutory } = s,
      allowances = s.housing + s.travel + s.food + s.extra;
    const rows = days.filter((x) => x.employee === employee);
    const overtime = Math.round(
      (rows.reduce((n, x) => n + x.overtime, 0) * s.overtime) / 60,
    );
    const loss = Math.round(
      (rows.reduce(
        (n, x) =>
          n + (x.status === "Absent" ? 2 : x.status === "Half-day" ? 1 : 0),
        0,
      ) *
        basic) /
        60,
    );
    const bonus = +v.bonus,
      incentive = +v.incentive,
      advance = +v.advance,
      deductions = +v.deductions;
    const net =
      basic +
      allowances +
      overtime +
      bonus +
      incentive -
      advance -
      deductions -
      statutory -
      loss;
    check(net >= 0, "Deductions exceed salary");
    const data = {
      branch,
      period: p.id,
      employee,
      basic,
      allowances,
      overtime,
      bonus,
      incentive,
      advance,
      deductions,
      statutory,
      loss,
      net,
      status: "Review",
    };
    await tx.payroll.upsert({
      where: { period_employee: { period: p.id, employee } },
      create: data,
      update: data,
    });
    count++;
  }
  check(count, "No unlocked employees");
}
