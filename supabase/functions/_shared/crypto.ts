import { argon2id, argon2Verify } from "npm:hash-wasm@4.11.0";
import { SignJWT, jwtVerify } from "npm:jose@5.2.0";
import { createHmac, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { Buffer } from "node:buffer";

// PEPPER comes from the environment (.env locally, Supabase secrets when hosted)
const PEPPER = Deno.env.get("PEPPER")!;
const ENC_KEY = Buffer.from(Deno.env.get("ENC_KEY")!, "hex");   // 32 bytes
const JWT_KEY = new TextEncoder().encode(Deno.env.get("JWT_SECRET")!);

export const makeSalt = () => randomBytes(16).toString("hex");

// SALT   = unique per user, stored in the DB.
// PEPPER = one secret, stored OUTSIDE the DB (.env), so a DB leak alone can't be cracked.
// HMAC-SHA256(pepper, salt+password) -> Argon2id (adds its own salt/params too).
const peppered = (pw: string, salt: string) =>
  createHmac("sha256", PEPPER).update(salt + pw).digest("hex");

export const hashPw = (pw: string, salt: string) =>
  argon2id({ password: peppered(pw, salt), salt: Buffer.from(salt, "hex"),
    parallelism: 1, iterations: 2, memorySize: 19456, hashLength: 32, outputType: "encoded" });

export const checkPw = (hash: string, pw: string, salt: string) =>
  argon2Verify({ password: peppered(pw, salt), hash });

export function encrypt(text: string) {          // AES-256-GCM for TOTP secrets
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", ENC_KEY, iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("hex")).join(".");
}
export function decrypt(blob: string) {
  const [iv, tag, enc] = blob.split(".").map((h) => Buffer.from(h, "hex"));
  const d = createDecipheriv("aes-256-gcm", ENC_KEY, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export const signJWT = (p: Record<string, unknown>) =>
  new SignJWT(p).setProtectedHeader({ alg: "HS256" }).setExpirationTime("2h").sign(JWT_KEY);
export const verifyJWT = async (t: string) => (await jwtVerify(t, JWT_KEY)).payload;
