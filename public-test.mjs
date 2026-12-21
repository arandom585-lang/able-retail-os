import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
export async function testPublic(browser) {
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "35679",
    ],
    { stdio: "inherit", env: { ...process.env, PUBLIC_DEMO: "true" } },
  );
  const base = "http://127.0.0.1:35679";
  try {
    for (let i = 0; i < 60; i++) {
      try {
        await fetch(base);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    p.setDefaultTimeout(10000);
    const post = (data) => p.request.post(base + "/api", { data });
    assert.equal((await post({ op: "ask", question: "stock" })).status(), 401);
    assert.equal((await post({ op: "login", login: "admin" })).status(), 400);
    await p.goto(base);
    await p.getByRole("button", { name: "Explore Demo" }).click();
    await p.getByRole("heading", { name: "Store overview" }).waitFor();
    await p.waitForTimeout(1100);
    mkdirSync(".cache", { recursive: true });
    await p.screenshot({ path: ".cache/dashboard.png" });
    assert.equal(
      (await post({ op: "write", payload: { table: "product" } })).status(),
      403,
    );
    assert.deepEqual(await (await fetch(base + "/api")).json(), { demo: true });
    for (const [route, name] of Object.entries({
      product: "Products",
      employee: "Employees",
      attendance: "Attendance",
      payroll: "Payroll",
    })) {
      await p.goto(base + "/#" + route);
      await p.reload();
      await p.getByRole("heading", { name, exact: true }).waitFor();
      await p.locator("tbody tr").first().waitFor();
      assert.equal(await p.getByText("New record").count(), 0);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert(
      (await (await post({ op: "ask", question: "low stock" })).json()).rows
        .length,
    );
    for (let i = 0; i < 16; i++) await post({ op: "ask", question: "" });
    assert.equal((await post({ op: "ask", question: "stock" })).status(), 429);
    for (let i = 0; i < 13; i++) await post({ op: "login", login: "admin" });
    assert.equal((await post({ op: "login", login: "admin" })).status(), 429);
    console.log(
      "PASS public read-only access, session isolation, deep links, reload, mobile and throttling",
    );
  } finally {
    server.kill();
  }
}
