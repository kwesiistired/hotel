import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return new Response("Forbidden", { status: 403 });
  const dump: Record<string, unknown> = {};
  for (const t of ["users", "deleted_users", "rooms", "bookings", "housekeeping_tasks", "audit_log", "permissions", "config_snapshots"])
    dump[t] = (await db.from(t).select("*")).data;
  const name = `backup-${new Date().toISOString()}.json`;
  await db.storage.createBucket("backups", { public: false }).catch(() => {});
  const { error } = await db.storage.from("backups").upload(name, JSON.stringify(dump), { contentType: "application/json" });
  return new Response(error ? error.message : name, { status: error ? 500 : 200 });
});
