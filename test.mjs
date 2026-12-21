import { testPublic } from "./public-test.mjs";
import { spawn, execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright-core";
const schema = "qa_" + Date.now();
const url = new URL(process.env.DATABASE_URL);
assert(["127.0.0.1", "localhost"].includes(url.hostname));
url.searchParams.set("schema", schema);
process.env.DATABASE_URL = url.href;
process.env.AI_MODE = "offline";
const db = new PrismaClient();
const run = (...args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
const base = "http://127.0.0.1:35678";
let cookie = "",
  server,
  browser;
async function call(body, ok = true) {
  const res = await fetch(base + "/api", {
    headers: { cookie, "Content-Type": "application/json", origin: base },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (res.headers.get("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  const out = await res.json();
  assert.equal(
    res.ok,
    ok,
    JSON.stringify(out?.error || body?.payload?.table || "unexpected status"),
  );
  return out;
}
const login = (login) =>
  call({
    op: "login",
    login,
    password:
      login === "manager"
        ? process.env.DEMO_PASSWORD
        : process.env["DEMO_" + login.toUpperCase() + "_PASSWORD"],
  });
const write = (table, values = {}, id, action = "save", ok = true) =>
  call({ op: "write", payload: { table, values, id, action } }, ok);
try {
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("prisma/seed.mjs");
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "35678",
    ],
    { stdio: "inherit" },
  );
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  assert.equal(await call(), null);
  await login("manager");
  const { today, data: d } = await call();
  assert.equal(d.employee.length, 42);
  assert.equal(d.variant.length, 600);
  assert.equal(d.attendance.length, 3780);
  assert.equal(
    d.balance.filter(
      (b) =>
        b.quantity !==
        d.movement
          .filter((x) => x.variant === b.variant)
          .reduce((n, x) => n + x.delta, 0),
    ).length,
    0,
  );
  assert.equal(await db.session_token.count(), 1);
  await write("product", { name: "QA shirt", department: 1, category: 1 });
  await write(
    "product",
    { name: "Test update", department: 1, category: 1 },
    151,
  );
  await write("variant", {
    product: 151,
    sku: "TEST",
    size: "XL",
    colour: "Blue",
    barcode: "122",
    location: "Main",
    minimum: 3,
    cost: "120.25",
  });
  await write(
    "movement",
    { variant: 601, kind: "Out", units: 2, reference: "test" },
    undefined,
    "save",
    false,
  );
  await write("purchase", { supplier: 1, due: today, variant: 601, units: 10 });
  await write("purchase", {}, 31, "Approve");
  await write("receipt", { line: 31, units: 4 });
  const id = (await call()).data.receipt[0].id;
  await write("receipt", {}, id, "Approve");
  await write("receipt", {}, id, "Approve", false);
  assert.equal((await call()).data.balance[0].quantity, 4);
  console.log("PASS ledger and receipt approvals");
  await write("employee", {
    name: "QA Staff",
    department: 2,
    designation: 1,
    phone: "test",
    emergency: "test",
    joined: today,
    employment: "Test",
    manager: "Demo",
    status: "Active",
    entitlement: 10,
  });
  await write("salary", {
    employee: 43,
    basic: 20000,
    housing: 0,
    travel: 0,
    food: 0,
    extra: 0,
    overtime: 120,
    statutory: 0,
  });
  await write("roster", { employee: 43, day: today, shift: 3 });
  await write(
    "roster",
    { employee: 43, day: today, shift: 1 },
    undefined,
    "save",
    false,
  );
  await write("attendance", {
    employee: 43,
    day: today,
    arrival: "10:00",
    departure: "19:00",
    status: "Present",
  });
  await write("absence", {}, 2, "Approve");
  await write("payroll", {
    month: today.slice(0, 7),
    bonus: 0,
    incentive: 0,
    advance: 0,
    deductions: 0,
  });
  assert.equal((await call()).data.payroll[0].net, 2012000);
  await write("expense", {
    category: "Rent",
    name: "Demo",
    day: today,
    amount: "10.22",
  });
  await write("task", {
    name: "QA",
    employee: 7,
    due: today,
    priority: "High",
  });
  assert((await call({ op: "ask", question: "சம்பளம்" })).rows.length);
  console.log("PASS attendance, shifts, leave, payroll, expenses and Tamil");
  await login("employee");
  const own = (await call()).data;
  assert(!own.product && !own.employee && !own.audit);
  assert(own.payroll.every((r) => r.employee === 7));
  await write("task", {}, 41, "Complete");
  await write("task", {}, 41, "Verify", false);
  await write(
    "product",
    { name: "test", department: 1, category: 1 },
    undefined,
    "save",
    false,
  );
  assert.equal(
    (await call({ op: "ask", question: "low stock" })).rows.length,
    0,
  );
  for (const role of ["admin", "owner", "hr", "inventory", "finance"]) {
    await login(role);
    assert.equal((await call()).user.login, role);
  }
  console.log("PASS all role logins, own data and unauthorized actions");
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(7000);
  await p.goto(base);
  await p.locator("input[type=password]").fill(process.env.DEMO_PASSWORD);
  await p.getByText("Open workspace").click();
  await p.getByRole("heading", { name: "Store overview" }).waitFor();
  await p.getByText("Inventory & supply").click();
  await p.getByRole("button", { name: "Products", exact: true }).click();
  await p.getByPlaceholder("Filter records…").fill("Test update");
  await p.locator("td").getByText("Test update").waitFor();
  await p.getByText("Ask ABLE AI").click();
  await p.getByText("Low stock", { exact: true }).click();
  await p.getByText(/At or below/).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(errors, []);
  console.log("PASS Chrome login, dashboard, product filtering and chat");
  await db.request_limit.deleteMany();
  await testPublic(browser);
} finally {
  await browser?.close();
  server?.kill();
  await db.$executeRawUnsafe("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await db.$disconnect();
}
