import { asc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { accessAccounts, users } from "../../drizzle/schema";
import { profiles, type Profile } from "../../shared/access";
import { COOKIE_NAME } from "../../shared/const";
import { protectedProcedure, publicProcedure, router } from "./trpc";
import { accessCookie, accessCookieOptions, accessDb, createAccess, materialProfile, sessionMs, startAccess } from "./access";
import { getSessionCookieOptions } from "./cookies";

function requireProfile(allowed: readonly Profile[]) {
  return protectedProcedure.use(({ ctx, next }) => {
    const profile = materialProfile(ctx);
    if (!profile || !allowed.includes(profile))
      throw new TRPCError({ code: "FORBIDDEN", message: "Acceso privado. Tu perfil no tiene permiso para esta operación." });
    return next({ ctx });
  });
}

export const viewerAccess = requireProfile(profiles);
export const operatorAccess = requireProfile(["admin", "operator"]);
export const adminAccess = requireProfile(["admin"]);

export const accessRouter = router({
  login: publicProcedure.input(z.string().trim().regex(/^[\w-]{43}$/)).mutation(async ({ ctx, input }) => {
    const token = await startAccess(input);
    ctx.res.clearCookie(COOKIE_NAME, getSessionCookieOptions(ctx.req));
    ctx.res.cookie(accessCookie, token, { ...accessCookieOptions(ctx.req), maxAge: sessionMs });
  }),
  list: adminAccess.query(async () => {
    const db = await accessDb();
    return db.select({ id: users.id, name: users.name, profile: accessAccounts.profile })
      .from(accessAccounts).innerJoin(users, eq(users.id, accessAccounts.userId)).orderBy(asc(users.name), asc(users.id));
  }),
  create: adminAccess.input(z.object({ name: z.string().trim().min(2).max(200), profile: z.enum(profiles) }))
    .mutation(async ({ input }) => {
      return { key: await createAccess(input.name, input.profile) };
    }),
  revoke: adminAccess.input(z.number().int().positive()).mutation(async ({ ctx, input }) => {
    if (input === ctx.user.id)
      throw new TRPCError({ code: "BAD_REQUEST", message: "Pide a otro administrador que revoque tu acceso." });
    const db = await accessDb();
    await db.delete(accessAccounts).where(eq(accessAccounts.userId, input));
  }),
});
