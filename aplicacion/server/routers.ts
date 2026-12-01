import { eq } from "drizzle-orm";
import { accessSessions } from "../drizzle/schema";
import { accessCookie, accessCookieOptions, accessDb, accessToken, hashToken, materialProfile } from "./_core/access";
import { accessRouter } from "./_core/accessRouter";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { materialRouter } from "./routers/material";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  material: materialRouter,
  access: accessRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user && { ...ctx.user, profile: materialProfile(ctx) }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const token = accessToken(ctx.req);
      if (token) {
        const db = await accessDb();
        await db.delete(accessSessions).where(eq(accessSessions.tokenHash, hashToken(token)));
        ctx.res.clearCookie(accessCookie, accessCookieOptions(ctx.req));
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
