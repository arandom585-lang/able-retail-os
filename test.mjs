import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = "http://127.0.0.1:35680";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "35680",
  ],
  { stdio: "inherit" },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().includes("/api") || !r.url().startsWith(base))
      errors.push(r.url());
  });
  p.setDefaultTimeout(7000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const heading = (name) =>
    p.getByRole("heading", { name, exact: true }).first().waitFor();
  await p.goto(base);
  await click("Explore Demo");
  await heading("Store overview");
  await p.getByText("11,801", { exact: true }).waitFor();
  console.log("PASS fresh browser and seeded dashboard");
  for (const [key, name] of Object.entries({
    product: "Products",
    variant: "Variants",
    balance: "Stock levels",
    employee: "Employees",
    attendance: "Attendance",
    payroll: "Payroll",
    purchase: "Purchase orders",
    supplier: "Suppliers",
    expense: "Expenses",
    customer: "Customers",
    task: "Tasks",
    asset: "Assets",
    reports: "Management report",
  })) {
    await p.goto(base + "/#" + key);
    await heading(name);
    if (key !== "reports") await p.locator("tbody tr").first().waitFor();
  }
  console.log("PASS module navigation");
  await p.goto(base + "/#product");
  await click("New record");
  await p.locator("input[name=name]").fill("Demo cotton tee");
  for (const f of ["department", "category"])
    await p.locator("select[name=" + f + "]").selectOption("1");
  await click("Save record");
  await p.getByText("Demo cotton tee", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Demo cotton tee", { exact: true }).waitFor();
  await p.goto(base + "/#movement");
  await click("New record");
  await p.locator("select[name=variant]").selectOption("1");
  await p.locator("select[name=kind]").selectOption("In");
  await p.locator("input[name=units]").fill("5");
  await p.locator("input[name=reference]").fill("Sample receipt");
  await click("Save record");
  await p.getByText("Sample receipt", { exact: true }).waitFor();
  await p.goto(base + "/#home");
  await p.getByText("11,806", { exact: true }).waitFor();
  await click("Ask ABLE AI");
  await p.locator(".assistant").getByText("Low stock", { exact: true }).click();
  await p.getByText(/At or below/).waitFor();
  console.log(
    "PASS local mutations, refresh, metric recalculation and assistant",
  );
  await p.reload();
  await p.locator("summary").click();
  await click("Sign out");
  await p.locator("input[type=password]").fill("demo123");
  await click("Sign in");
  await heading("Store overview");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.goto(base + "/#product");
  await p.getByText("Demo cotton tee", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  assert.equal((await fetch(base + "/api", { method: "POST" })).status, 403);
  const other = await browser.newPage();
  await other.goto(base);
  await other.getByText("Explore Demo", { exact: true }).click();
  await other.getByText("11,801", { exact: true }).waitFor();
  console.log(
    "PASS Owner login, mobile, isolated sessions and no backend requests",
  );
} finally {
  await browser?.close();
  server.kill();
}
