import assert from "node:assert/strict";
import { hostedDatabase } from "./lib/hosted.ts";
const target = new URL(
  "postgresql://ep-test-pooler.ap-southeast-1.aws.neon.tech/able_retail_demo",
);
target.username = "example";
target.password = "fixture";
target.search = "?sslmode=disable&connection_limit=100";
const checked = new URL(hostedDatabase(target.href));
assert.equal(checked.searchParams.get("sslmode"), "require");
assert.equal(checked.searchParams.get("sslaccept"), "strict");
assert.equal(checked.searchParams.get("connection_limit"), "2");
assert.throws(() => hostedDatabase(undefined));
assert.throws(() =>
  hostedDatabase(target.href.replace("able_retail_demo", "production")),
);
target.hostname = "localhost";
assert.throws(() => hostedDatabase(target.href));
console.log("PASS hosted connection safeguards");
