import { z } from "zod";
import { check, db, Tx, User, today } from "./server";
import { fields, editable, Row } from "./catalog";
import { hours, generate } from "./workforce";
const request = z.object({
  table: z.string(),
  id: z.number().int().positive().optional(),
  action: z
    .enum([
      "save",
      "Approve",
      "Reject",
      "Pay",
      "Complete",
      "Verify",
      "Resolve",
      "Check in",
      "Check out",
    ])
    .default("save"),
  values: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
});
const pending = [
  "purchase",
  "receipt",
  "incident",
  "requisition",
  "expense",
  "absence",
  "correction",
  "payroll",
];
async function move(
  tx: Tx,
  branch: number,
  variant: number,
  kind: string,
  units: number,
  reference: string,
) {
  const b = await tx.balance.findFirstOrThrow({ where: { variant, branch } });
  const delta =
    kind === "Count"
      ? units - b.quantity
      : kind === "In" || kind === "Receipt"
        ? units
        : -units;
  check(b.quantity + delta >= 0, "Insufficient stock");
  await tx.balance.update({
    where: { id: b.id, branch },
    data: { quantity: { increment: delta } },
  });
  await tx.movement.createMany({
    data: [{ branch, variant, kind, delta, day: today(), reference }],
  });
}
export async function write(u: User, input: unknown) {
  const list = z
    .array(request)
    .min(1)
    .max(200)
    .parse(Array.isArray(input) ? input : [input]);
  check(
    list.length === 1 ||
      list.every(
        (x) =>
          ["variant", "product", "movement"].includes(x.table) &&
          !x.id &&
          x.action === "save",
      ),
  );
  const branch = u.branch;
  await db.$transaction(
    async (tx) => {
      for (const { table: t, id, action: a, values } of list) {
        check(u.tables.includes(t));
        const own = u.own;
        const load = async (table: string, key: number) => {
          const [r] = await tx.$queryRawUnsafe<Row[]>(
            "select * from " + table + " where branch=$1 and id=$2 for update",
            branch,
            key,
          );
          check(r, "Record unavailable");
          return r;
        };
        const r = id ? await load(t, id) : {};
        if (own && id) check(r.employee === u.employee);
        let record = id;
        if (a === "Check in" || a === "Check out") {
          check(t === "attendance" && !id);
          const employee = own
            ? u.employee
            : z.coerce.number().int().positive().parse(values.employee);
          await load("employee", employee);
          const day = today(),
            time = new Intl.DateTimeFormat("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            }).format(new Date());
          if (a === "Check in")
            await tx.attendance.createMany({
              data: [
                {
                  employee,
                  branch,
                  day,
                  arrival: time,
                  departure: "",
                  status: "Present",
                },
              ],
            });
          else {
            const row = await tx.attendance.findFirstOrThrow({
              where: {
                branch,
                employee,
                day,
                status: "Present",
                departure: "",
              },
            });
            await hours(tx, branch, {
              employee,
              day,
              arrival: row.arrival,
              departure: time,
              status: "Present",
            });
          }
        } else if (a === "save") {
          check(!own || ["absence", "correction"].includes(t));
          check(!id || editable.includes(t));
          const specs = fields(t);
          check(specs.length);
          const v: Row = {};
          for (const { name, options, type, ref } of specs) {
            const raw = own && name === "employee" ? u.employee : values[name];
            if (ref || type === "#") {
              v[name] = z.coerce
                .number()
                .int()
                .min(
                  ref ||
                    (name === "units" && values.kind !== "Count") ||
                    name === "rating"
                    ? 1
                    : 0,
                )
                .max(name === "rating" ? 5 : 2147483647)
                .parse(raw);
              if (ref) await load(ref, Number(v[name]));
            } else if (type === "!") {
              const amount = z
                .string()
                .regex(/^\d{1,7}(\.\d{1,2})?$/)
                .parse(String(raw));
              v[name] = Math.round(Number(amount) * 100);
            } else {
              const s = z
                .string()
                .trim()
                .min(type === "?" ? 0 : 1)
                .max(500)
                .parse(raw ?? "");
              if (options) check(options.includes(s), "Invalid option");
              if (type === "~") z.iso.date().parse(s);
              if (type === "%") z.iso.date().parse(s + "-01");
              if (type === "*")
                check(/^([01]\d|2[0-3]):[0-5]\d$/.test(s), "Invalid time");
              v[name] = s;
            }
          }
          if (t === "movement")
            await move(
              tx,
              branch,
              +v.variant,
              String(v.kind),
              +v.units,
              String(v.reference),
            );
          else if (t === "payroll") await generate(tx, branch, v);
          else if (t === "attendance") await hours(tx, branch, v);
          else {
            const { location, variant, units } = v;
            if (t === "variant") delete v.location;
            if (t === "purchase") {
              delete v.variant;
              delete v.units;
            }
            if (t === "receipt") {
              const line = await load("line", +v.line);
              const order = await load("purchase", +line.purchase);
              check(
                ["Approved", "Partial"].includes(String(order.status)) &&
                  +units <= +line.units - Number(line.received),
                "Approve the order and check outstanding units",
              );
            }
            const keys = Object.keys(v),
              args = [branch, ...Object.values(v)],
              params = keys.map((_, i) => "$" + (i + 2));
            const sql = id
              ? "update " +
                t +
                " set " +
                keys.map((k, i) => k + "=" + params[i]).join(",") +
                " where branch=$1 and id=$" +
                (args.length + 1)
              : "insert into " +
                t +
                " (branch," +
                keys.join(",") +
                ") values ($1," +
                params.join(",") +
                ")";
            const [saved] = await tx.$queryRawUnsafe<{ id: number }[]>(
              sql + " returning id",
              ...args,
              ...(id ? [id] : []),
            );
            record = saved.id;
            if (t === "variant")
              await tx.balance.upsert({
                where: { variant: record },
                create: {
                  branch,
                  variant: record,
                  location: String(location),
                  quantity: 0,
                },
                update: { location: String(location) },
              });
            if (t === "purchase")
              await tx.line.createMany({
                data: [
                  {
                    branch,
                    purchase: record,
                    variant: +variant,
                    units: +units,
                  },
                ],
              });
          }
        } else {
          check(id);
          let status = "";
          if (a === "Complete" && t === "task" && r.status === "Open")
            status = "Completed";
          else {
            check(!own);
            if (a === "Verify" && t === "task" && r.status === "Completed")
              status = "Verified";
            if (a === "Resolve" && t === "complaint" && r.status === "Open")
              status = "Resolved";
            if (
              a === "Pay" &&
              ["expense", "payroll"].includes(t) &&
              r.status === "Approved"
            )
              status = "Paid";
            if (
              ["Approve", "Reject"].includes(a) &&
              pending.includes(t) &&
              r.status === (t === "payroll" ? "Review" : "Pending")
            ) {
              status = a === "Approve" ? "Approved" : "Rejected";
              if (a === "Approve") {
                if (t === "incident")
                  await move(
                    tx,
                    branch,
                    +r.variant,
                    String(r.kind),
                    +r.units,
                    "Incident " + id,
                  );
                if (t === "receipt") {
                  const line = await load("line", +r.line);
                  const order = await load("purchase", +line.purchase);
                  const received = +line.received + Number(r.units);
                  check(
                    ["Approved", "Partial"].includes(String(order.status)) &&
                      received <= +line.units,
                    "Delivery exceeds outstanding order",
                  );
                  await tx.line.update({
                    where: { id: +line.id, branch },
                    data: { received },
                  });
                  await tx.purchase.update({
                    where: { id: +order.id, branch },
                    data: {
                      status:
                        received === +line.units ? "Delivered" : "Partial",
                    },
                  });
                  await move(
                    tx,
                    branch,
                    +line.variant,
                    "Receipt",
                    +r.units,
                    "GRN " + id,
                  );
                }
                if (t === "absence") {
                  const e = await load("employee", +r.employee);
                  check(
                    (await tx.absence.count({
                      where: {
                        branch,
                        employee: +r.employee,
                        day: { startsWith: String(r.day).slice(0, 4) },
                        status: "Approved",
                      },
                    })) < Number(e.entitlement),
                    "No leave remaining",
                  );
                  await hours(tx, branch, {
                    ...r,
                    status: "Leave",
                    arrival: "",
                    departure: "",
                  });
                }
                if (t === "correction")
                  await hours(tx, branch, { ...r, status: "Present" });
              }
              await tx.approval.createMany({
                data: [
                  {
                    branch,
                    account: u.id,
                    entity: t,
                    record: id,
                    decision: status,
                  },
                ],
              });
            }
          }
          check(status, "Transition unavailable");
          await tx.$executeRawUnsafe(
            "update " + t + " set status=$1 where branch=$2 and id=$3",
            status,
            branch,
            id,
          );
        }
        await tx.audit.createMany({
          data: [
            {
              branch,
              account: u.id,
              action:
                (a === "save" ? (id ? "Updated" : "Recorded") : a) +
                " " +
                t +
                " " +
                (record || ""),
            },
          ],
        });
      }
    },
    { isolationLevel: "Serializable", timeout: 20000 },
  );
}
