import {router,publicProcedure} from './trpc';
import {materialRouter} from './routers/material';
export const appRouter=router({auth:router({me:publicProcedure.query(({ctx})=>ctx.user)}),material:materialRouter});
export type AppRouter=typeof appRouter;
