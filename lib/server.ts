import { hostedDatabase } from "./hosted";
import { PrismaClient, Prisma } from "@prisma/client";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { modules, self, Data, Row } from "./catalog";
const cache = globalThis as unknown as { db?: PrismaClient };
export const db = (cache.db ??= new PrismaClient(
  process.env.VERCEL
    ? { datasourceUrl: hostedDatabase(process.env.DATABASE_URL) }
    : undefined,
));
export type Tx = Prisma.TransactionClient;
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
export function check(ok: unknown, msg = "Permission denied"): asserts ok {
  if (!ok) throw new Error("ABLE " + msg);
}
const hash = (s: string) =>
  createHash("sha256")
    .update((demo ? "public:" : "private:") + s)
    .digest("hex");
export const demo = process.env.PUBLIC_DEMO === "true" || !!process.env.VERCEL;
const attempts = new Map<string, number[]>();
export async function auth(body: unknown, logout = false) {
  const jar = await cookies(),
    token = hash(jar.get("able")?.value || "");
  if (logout) {
    await db.session_token.deleteMany({ where: { token } });
    jar.delete("able");
    return;
  }
  const { login, password } = z
    .object({
      login: z.string().regex(/^[a-z]{2,30}$/),
      password: z.string().max(256).default(""),
    })
    .parse(body);
  const u = await db.account.findUnique({ where: { login } });
  if (demo) {
    check(
      u &&
        ["manager", "hr", "inventory", "finance", "employee"].includes(login) &&
        u.branch === 1,
      "Invalid demo role",
    );
    const branch = await db.branch.findFirst({
      where: { id: 1, name: "Zudio Nagercoil Demo" },
    });
    check(branch, "Demo data required");
  } else {
    const recent = (attempts.get(login) || []).filter(
      (t) => Date.now() - t < 60000,
    );
    check(recent.length < 10, "Try again in a minute");
    attempts.set(login, [...recent, Date.now()]);

    const [salt, digest] = (u?.password || "demo:" + "0".repeat(128)).split(
      ":",
    );
    check(
      timingSafeEqual(
        scryptSync(password, salt, 64),
        Buffer.from(digest, "hex"),
      ) && u,
      "Invalid login",
    );
    attempts.delete(login);
  }
  check(u);
  const raw = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + (demo ? 1800000 : 28800000));
  await db.$transaction([
    db.session_token.deleteMany({ where: { token } }),
    db.session_token.createMany({
      data: [{ account: u.id, branch: u.branch, token: hash(raw), expires }],
    }),
    ...(demo
      ? []
      : [
          db.audit.createMany({
            data: [
              {
                branch: u.branch,
                account: u.id,
                action: "Signed in · " + login,
              },
            ],
          }),
        ]),
  ]);
  jar.set("able", raw, {
    httpOnly: true,
    sameSite: "strict",
    secure: !!process.env.VERCEL || process.env.SECURE_COOKIE === "true",
    path: "/",
    expires,
  });
}
export async function identity() {
  const token = hash((await cookies()).get("able")?.value || "");
  const s = await db.session_token.findFirst({
    where: { token, expires: { gt: new Date() } },
  });
  if (!s) return null;
  const u = await db.account.findFirstOrThrow({
    where: { branch: s.branch, id: s.account },
  });
  if (demo && (u.branch !== 1 || ["admin", "owner"].includes(u.login)))
    return null;
  const caps = (await db.permission.findMany({ where: { role: u.role } })).map(
    (p) => p.capability,
  );
  const own = caps.includes("own");
  const tables = Object.keys(modules).filter(
    (t) =>
      caps.includes("all") ||
      caps.includes(modules[t].split("|")[0]) ||
      (own && self.includes(t)),
  );
  const branch = await db.branch.findUniqueOrThrow({ where: { id: u.branch } });
  return {
    demo,
    id: u.id,
    employee: u.employee,
    branch: u.branch,
    workspace: branch.name,
    role: u.role,
    login: u.login,
    own,
    tables,
  };
}
export type User = NonNullable<Awaited<ReturnType<typeof identity>>>;
export async function snapshot(u: User) {
  const data: Data = {};
  await Promise.all(
    u.tables.map(async (t) => {
      const rows = await db.$queryRawUnsafe<Row[]>(
        "select * from " +
          t +
          " where branch=$1" +
          (u.own ? " and employee=$2" : "") +
          " order by id desc",
        u.branch,
        ...(u.own ? [u.employee] : []),
      );
      data[t] = rows;
    }),
  );
  if (data.payroll) {
    const periods = await db.period.findMany({ where: { branch: u.branch } });
    for (const r of data.payroll) {
      r.month = periods.find((p) => p.id === r.period)?.month || "";
      r.gross =
        Number(r.basic) +
        Number(r.allowances) +
        Number(r.overtime) +
        Number(r.bonus) +
        Number(r.incentive);
    }
  }
  if (!data.employee)
    data.people = await db.employee.findMany({
      where: { branch: u.branch, ...(u.own ? { id: u.employee } : {}) },
      select: { name: true, id: true },
    });
  if (u.own)
    data.shifts = await db.shift.findMany({
      where: { branch: u.branch },
      select: { id: true, name: true, starts: true, ends: true },
    });
  if (data.attendance) {
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    for (const a of data.attendance)
      a.hours =
        a.arrival && a.departure
          ? (
              (mins(String(a.departure)) - mins(String(a.arrival))) /
              60
            ).toFixed(2)
          : "—";
    const people = await db.employee.findMany({
      where: { branch: u.branch, ...(u.own ? { id: u.employee } : {}) },
      select: { id: true, entitlement: true },
    });
    for (const person of people) {
      const used = data.absence.filter(
        (a) =>
          a.employee === person.id &&
          a.status === "Approved" &&
          String(a.day).startsWith(today().slice(0, 4)),
      ).length;
      const row = (data.employee || data.people).find(
        (e) => e.id === person.id,
      );
      if (row) row.remaining = person.entitlement - used;
    }
  }
  return data;
}
