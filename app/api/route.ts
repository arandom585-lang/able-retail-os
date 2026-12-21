import { allow } from "../../lib/limits";
import { demo } from "../../lib/server";
import { auth, identity, snapshot, today } from "../../lib/server";
import { write } from "../../lib/write";
import { ask, mode } from "../../lib/assistant";
import { ZodError } from "zod";
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  if (!(await allow(req, "read")))
    return json({ error: "Too many requests" }, 429);
  const user = await identity();
  return json(
    user
      ? { user, data: await snapshot(user), today: today(), provider: mode() }
      : demo
        ? { demo: true }
        : null,
  );
}
export async function POST(req: Request) {
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      (req.headers.get("origin") &&
        new URL(req.headers.get("origin")!).host !== req.headers.get("host"))
    )
      return json({ error: "Invalid origin" }, 403);
    const raw = await req.text();
    if (raw.length > (demo ? 2048 : 500000))
      return json({ error: "Request too large" }, 413);
    const b = JSON.parse(raw);
    if (demo && b.op === "write")
      return json({ error: "Read-only demonstration" }, 403);
    if (
      (b.op === "login" || b.op === "ask") &&
      !(await allow(req, b.op === "ask" ? "ask" : "auth"))
    )
      return json({ error: "Try again in a minute" }, 429);
    if (b.op === "login" || b.op === "logout") await auth(b, b.op === "logout");
    else {
      const u = await identity();
      if (!u) return json({ error: "Sign in required" }, 401);
      if (b.op === "ask") return json(await ask(u, b.question));
      if (b.op !== "write") return json({ error: "Invalid action" }, 400);
      await write(u, b.payload);
    }
    return json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return json(
      {
        error: msg.startsWith("ABLE ")
          ? msg.slice(5)
          : e instanceof ZodError
            ? "Check required fields, dates and amounts"
            : "Unable to save. Check duplicate entries, shift conflicts or stale records.",
      },
      400,
    );
  }
}
