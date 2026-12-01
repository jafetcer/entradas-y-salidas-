import { createHash, randomBytes, randomUUID } from "node:crypto";
import { parse } from "cookie";
import { and, eq, gt, lte } from "drizzle-orm";
import type { Request } from "express";
import { TRPCError } from "@trpc/server";
import { accessAccounts, accessSessions, users } from "../../drizzle/schema";
import type { Profile } from "../../shared/access";
import { getDb } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";

export const accessCookie = "material_access";
export const sessionMs = 12 * 60 * 60 * 1000;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function accessToken(req: Request) {
  return parse(req.headers.cookie ?? "")[accessCookie];
}

export function accessCookieOptions(req: Request) {
  return { ...getSessionCookieOptions(req), sameSite: "lax" as const };
}

export async function accessDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de datos no disponible." });
  return db;
}

export async function createAccess(name: string, profile: Profile) {
  const db = await accessDb();
  const key = randomBytes(32).toString("base64url");
  await db.transaction(async tx => {
    const [user] = await tx.insert(users).values({
      openId: "material-" + randomUUID(),
      name,
      loginMethod: "access-key",
      role: profile === "admin" ? "admin" : "user",
    }).returning({ id: users.id });
    await tx.insert(accessAccounts).values({ userId: user.id, keyHash: hashToken(key), profile });
  });
  return key;
}

export async function startAccess(key: string) {
  const db = await accessDb();
  const [account] = await db.select().from(accessAccounts).where(eq(accessAccounts.keyHash, hashToken(key)));
  if (!account) throw new TRPCError({ code: "UNAUTHORIZED", message: "La clave de acceso no es válida." });
  const now = Date.now();
  const token = randomBytes(32).toString("base64url");
  await db.delete(accessSessions).where(lte(accessSessions.expiresMs, now));
  await db.insert(accessSessions).values({ tokenHash: hashToken(token), userId: account.userId, expiresMs: now + sessionMs });
  return token;
}

export async function readAccess(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return undefined;
  const db = await accessDb();
  const [session] = await db.select({ user: users, profile: accessAccounts.profile })
    .from(accessSessions)
    .innerJoin(accessAccounts, eq(accessAccounts.userId, accessSessions.userId))
    .innerJoin(users, eq(users.id, accessAccounts.userId))
    .where(and(eq(accessSessions.tokenHash, hashToken(token)), gt(accessSessions.expiresMs, Date.now())));
  return session;
}

export function materialProfile(ctx: { user: { openId: string } | null; profile?: Profile }): Profile | null {
  if (!ctx.user) return null;
  return ctx.profile ?? (ctx.user.openId === ENV.ownerOpenId ? "admin" : null);
}
