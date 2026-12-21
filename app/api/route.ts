// The browser owns all records. This endpoint never serves user data.
export function GET() {
  return Response.json({ demo: true, storage: "browser" });
}
export function POST() {
  return Response.json({ error: "Browser-only demo" }, { status: 403 });
}
