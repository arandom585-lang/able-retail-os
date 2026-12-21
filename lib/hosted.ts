// Only a separately provisioned Neon demo database may back a hosted tour.
// Migrations use the direct connection in a separate provisioning process.
export function hostedDatabase(raw: string | undefined) {
  let url: URL;
  try {
    url = new URL(raw ?? "");
  } catch {
    throw new Error("Missing or invalid demo database configuration");
  }
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !/^[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname) ||
    url.pathname !== "/able_retail_demo" ||
    !url.username ||
    !url.password
  ) {
    throw new Error("A dedicated pooled Neon demo connection is required");
  }
  url.search = "";
  url.searchParams.set("sslmode", "require");
  url.searchParams.set("sslaccept", "strict");
  url.searchParams.set("connection_limit", "2");
  url.searchParams.set("connect_timeout", "15");
  url.searchParams.set("pool_timeout", "20");
  return url.href;
}
