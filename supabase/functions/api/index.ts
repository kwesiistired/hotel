import { createClient } from "npm:@supabase/supabase-js@2";
import * as OTPAuth from "npm:otpauth@9.2.2";
import { createHash } from "node:crypto";
import { makeSalt, hashPw, checkPw, encrypt, decrypt, signJWT, verifyJWT } from "../_shared/crypto.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const log = (actor: string | null, action: string, target?: string, detail?: string) =>
  db.from("audit_log").insert({ actor, action, target, detail });
const totp = (secret: string, email = "user") =>
  new OTPAuth.TOTP({ issuer: "HotelMS", label: email, secret: OTPAuth.Secret.fromBase32(secret) });

// AUTHORIZATION: permission table + auditor restrictions
async function can(actor: any, action: string, target?: { role?: string }) {
  const { data } = await db.from("permissions").select("action").eq("role_id", actor.role_id).eq("action", action);
  if (!data?.length) return false;
  if (actor.role === "auditor" && (action === "roles.change" || target?.role === "admin")) return false;
  return true;
}
const roleOf = async (name: string) => (await db.from("roles").select("id").eq("name", name).single()).data!.id;

async function createUser(email: string, full_name: string, password: string, role: string) {
  if (!password || password.length < 10) throw new Error("Password must be at least 10 characters");
  const salt = makeSalt();
  const { error } = await db.from("users").insert({
    email: email.toLowerCase(), full_name, salt, password_hash: await hashPw(password, salt), role_id: await roleOf(role) });
  if (error) throw new Error(error.message.includes("duplicate") ? "Email already registered" : error.message);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { action, ...p } = await req.json();

    // ---------- public ----------
    if (action === "bootstrap") {                       // first admin, one time only
      const { count } = await db.from("users").select("*", { count: "exact", head: true });
      if (count || p.token !== Deno.env.get("BOOTSTRAP_TOKEN")) return out({ error: "Forbidden" }, 403);
      await createUser(p.email, p.full_name, p.password, "admin"); return out({ ok: true });
    }
    if (action === "register") {                        // public sign-up = guest only
      await createUser(p.email, p.full_name, p.password, "guest"); return out({ ok: true });
    }
    if (action === "login") {
      const { data: u } = await db.from("users").select("*, roles(name)").eq("email", String(p.email).toLowerCase()).maybeSingle();
      // IDENTIFICATION + AUTHENTICATION factor 1 (password)
      if (!u || !(await checkPw(u.password_hash, p.password, u.salt))) { await log(u?.id ?? null, "login.failed"); return out({ error: "Invalid credentials" }, 401); }
      // factor 2 (TOTP)
      if (u.totp_enabled) {
        if (!p.code) return out({ need_code: true });
        if (totp(decrypt(u.totp_secret)).validate({ token: p.code, window: 1 }) === null) { await log(u.id, "2fa.failed"); return out({ error: "Invalid 2FA code" }, 401); }
      }
      await log(u.id, "login.ok");
      return out({ token: await signJWT({ sub: u.id }), role: u.roles.name, name: u.full_name, totp_enabled: u.totp_enabled });
    }

    // ---------- authenticated ----------
    const tok = req.headers.get("x-user-token"); if (!tok) return out({ error: "Unauthorized" }, 401);
    const { sub } = await verifyJWT(tok);
    const { data: me } = await db.from("users").select("*, roles(name)").eq("id", sub).single();
    if (!me) return out({ error: "Unauthorized" }, 401);
    me.role = me.roles.name;

    if (action === "totp.setup") {
      const secret = new OTPAuth.Secret({ size: 20 }).base32;
      await db.from("users").update({ totp_secret: encrypt(secret), totp_enabled: false }).eq("id", me.id);
      return out({ secret, uri: totp(secret, me.email).toString() });
    }
    if (action === "totp.enable") {
      if (totp(decrypt(me.totp_secret)).validate({ token: p.code, window: 1 }) === null) return out({ error: "Wrong code" }, 400);
      await db.from("users").update({ totp_enabled: true }).eq("id", me.id); await log(me.id, "2fa.enabled"); return out({ ok: true });
    }
    if (action === "overview") {
      const res: any = { me: { name: me.full_name, role: me.role, totp: me.totp_enabled, email: me.email }, rooms: (await db.from("rooms").select("*").order("number")).data };
      if (me.role === "guest") res.bookings = (await db.from("bookings").select("*, rooms(number)").eq("guest_id", me.id)).data;
      else if (await can(me, "bookings.view")) res.bookings = (await db.from("bookings").select("*, rooms(number)").order("check_in")).data;
      if (await can(me, "housekeeping.update")) res.tasks = (await db.from("housekeeping_tasks").select("*, rooms(number)").order("id")).data;
      if (await can(me, "users.view")) res.users = (await db.from("users").select("id,full_name,email,roles(name)")).data;
      if (await can(me, "audit.view")) res.audit = (await db.from("audit_log").select("*").order("at", { ascending: false }).limit(30)).data;
      if (await can(me, "deleted.view")) {
        const { data: del } = await db.from("deleted_users").select("id,full_name,email,role_id,deleted_at,deleted_by").order("deleted_at", { ascending: false }).limit(50);
        const roleNames = Object.fromEntries(((await db.from("roles").select("id,name")).data ?? []).map((r: any) => [r.id, r.name]));
        const byIds = [...new Set((del ?? []).map((x: any) => x.deleted_by).filter(Boolean))];
        const { data: who } = byIds.length ? await db.from("users").select("id,full_name").in("id", byIds) : { data: [] };
        const whoMap = Object.fromEntries((who ?? []).map((x: any) => [x.id, x.full_name]));
        res.deleted = (del ?? []).map((x: any) => ({ id: x.id, full_name: x.full_name, email: x.email, role: roleNames[x.role_id] ?? "unknown",
          deleted_at: x.deleted_at, deleted_by_name: whoMap[x.deleted_by] ?? "an account that no longer exists" }));
      }
      res.creds = await can(me, "credentials.view");
      if (await can(me, "config.restore")) res.snapshots = (await db.from("config_snapshots").select("id,created_at").order("id", { ascending: false })).data;
      return out(res);
    }
    if (action === "book") {
      const guest_id = me.role === "guest" ? me.id : p.guest_id;
      if (me.role !== "guest" && !(await can(me, "bookings.manage"))) return out({ error: "Forbidden" }, 403);
      await db.from("bookings").insert({ guest_id, room_id: p.room_id, check_in: p.check_in, check_out: p.check_out });
      await log(me.id, "booking.create", guest_id); return out({ ok: true });
    }
    if (action === "user.create") {
      if (!(await can(me, "users.create", { role: p.role }))) return out({ error: "Forbidden" }, 403);
      await createUser(p.email, p.full_name, p.password, p.role); await log(me.id, "user.create", undefined, p.email + " as " + p.role); return out({ ok: true });
    }
    if (action === "role.change") {
      const { data: t } = await db.from("users").select("id, roles(name)").eq("id", p.user_id).single();
      if (!(await can(me, "roles.change", { role: t?.roles.name }))) return out({ error: "Forbidden" }, 403);
      await db.from("users").update({ role_id: await roleOf(p.role) }).eq("id", p.user_id);
      await log(me.id, "role.change", p.user_id, `${t?.roles.name} -> ${p.role}`); return out({ ok: true });
    }
    if (action === "user.delete") {                     // soft delete -> archived in deleted_users
      const { data: t } = await db.from("users").select("id, roles(name)").eq("id", p.user_id).single();
      if (!(await can(me, "users.delete", { role: t?.roles.name })) || t?.id === me.id) return out({ error: "Forbidden" }, 403);
      await db.rpc("delete_user", { uid: p.user_id, by: me.id }); await log(me.id, "user.delete", p.user_id); return out({ ok: true });
    }
    if (action === "task.done") {
      if (!(await can(me, "housekeeping.update"))) return out({ error: "Forbidden" }, 403);
      await db.from("housekeeping_tasks").update({ done: true }).eq("id", p.id); return out({ ok: true });
    }
    // View-only list of password hashes and salts (admin and auditor). Passwords themselves are never stored.
    if (action === "credentials.list") {
      if (!(await can(me, "credentials.view"))) return out({ error: "Forbidden" }, 403);
      const { data } = await db.from("users").select("id,full_name,email,password_hash,salt,created_at,roles(name)").order("created_at");
      const pepper = Deno.env.get("PEPPER")!;
      // Never return the pepper itself, even to privileged users. A fingerprint
      // lets auditors verify that a server-side pepper is configured without exposing it.
      await log(me.id, "credentials.view", undefined, `${data?.length ?? 0} accounts`);
      return out({ users: data, algorithm: "Argon2id", pepper_configured: Boolean(pepper), pepper: null,
        pepper_fingerprint: createHash("sha256").update(pepper).digest("hex").slice(0, 12) });
    }
    // Restore points = CONFIGURATION ONLY (permissions). Data tables are never touched.
    if (action === "config.snapshot") {
      if (!(await can(me, "backup.run"))) return out({ error: "Forbidden" }, 403);
      const { data } = await db.from("permissions").select("*");
      await db.from("config_snapshots").insert({ config: { permissions: data }, created_by: me.id }); await log(me.id, "config.snapshot"); return out({ ok: true });
    }
    if (action === "config.restore") {
      if (!(await can(me, "config.restore"))) return out({ error: "Forbidden" }, 403);
      const { data: s } = await db.from("config_snapshots").select("*").eq("id", p.snapshot_id).single();
      let perms = s.config.permissions as any[];
      if (me.role === "auditor") {                      // auditor can't change admin-affecting config
        const adminId = await roleOf("admin");
        const cur = (await db.from("permissions").select("*").eq("role_id", adminId)).data!;
        perms = [...perms.filter((x) => x.role_id !== adminId), ...cur];
      }
      await db.from("permissions").delete().neq("action", "");
      await db.from("permissions").insert(perms); await log(me.id, "config.restore", undefined, "snapshot " + p.snapshot_id); return out({ ok: true });
    }
    return out({ error: "Unknown action" }, 400);
  } catch (e) { return out({ error: (e as Error).message }, 400); }
});
