import {router,publicProcedure} from './trpc.js';
import {materialRouter} from './routers/material.js';
export const appRouter=router({auth:router({me:publicProcedure.query(({ctx})=>ctx.user)}),material:materialRouter});
export type AppRouter=typeof appRouter;
