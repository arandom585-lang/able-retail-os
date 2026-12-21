import { createHash } from "node:crypto";
import { db } from "./server";

export async function allow(req: Request, kind: "auth" | "ask" | "read") {
  const ip = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "shared"
    : "local";
  const bucket = createHash("sha256")
    .update(kind + ":" + ip + ":" + Math.floor(Date.now() / 60000))
    .digest("hex");
  const [row] = await db.$queryRaw<
    { hits: number }[]
  >`INSERT INTO request_limit(bucket,hits,expires)
 VALUES (${bucket},1,now()+interval '2 minutes')
 ON CONFLICT(bucket) DO UPDATE SET hits=request_limit.hits+1 RETURNING hits`;
  if (row.hits === 1) {
    await db.$executeRaw`DELETE FROM request_limit WHERE expires < now()`;
    await db.session_token.deleteMany({
      where: { expires: { lt: new Date() } },
    });
  }
  return row.hits <= { auth: 12, ask: 15, read: 60 }[kind];
}
