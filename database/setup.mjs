import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const random = () => randomBytes(16).toString("hex");
const template = readFileSync(".env.example", "utf8");
writeFileSync(
  ".env",
  template
    .replaceAll("replace_with_random_hex", random())
    .replaceAll("replace_with_private_password", random),
  { flag: "wx" },
);
console.log("Local secrets created in .env");
