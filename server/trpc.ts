import { initTRPC, TRPCError } from '@trpc/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import superjson from 'superjson';
import type { IncomingMessage } from 'node:http';
import type { AppUser } from '../shared/models.js';
export type Context = { db:SupabaseClient; user:AppUser|null };
export async function createContext({req}:{req:IncomingMessage}):Promise<Context> {
  const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)throw new TRPCError({code:'INTERNAL_SERVER_ERROR',message:'La conexión a Supabase no está configurada.'});
  const authorization=req.headers.authorization || '';
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:authorization?{Authorization:authorization}:{}}});
  if(!authorization.startsWith('Bearer '))return {db,user:null};
  const {data,error}=await db.auth.getUser(authorization.slice(7));
  if(error||!data.user)return {db,user:null};
  const account=data.user;
  const {data:role,error:roleError}=await db.rpc('material_access_role');
  if(roleError)throw new TRPCError({code:'INTERNAL_SERVER_ERROR',message:'No se pudo comprobar el permiso de acceso. Intenta nuevamente.'});
  return {db,user:{id:account.id,openId:account.id,email:account.email||'',name:account.email||'Cuenta autorizada',role:role||null}};
}
const t=initTRPC.context<Context>().create({transformer:superjson});
export const router=t.router;
export const publicProcedure=t.procedure;
export const protectedProcedure=t.procedure.use(({ctx,next})=>{
  if(!ctx.user)throw new TRPCError({code:'UNAUTHORIZED',message:'Inicia sesión para abrir el control privado.'});
  if(!ctx.user.role)throw new TRPCError({code:'FORBIDDEN',message:'Esta cuenta no tiene permiso. Solicita al administrador que autorice tu correo.'});
  return next({ctx:{...ctx,user:ctx.user}});
});
export const adminProcedure=protectedProcedure.use(({ctx,next})=>{
  if(ctx.user.role!=='admin')throw new TRPCError({code:'FORBIDDEN',message:'Solo el administrador puede modificar el catálogo o la configuración.'});
  return next({ctx});
});
export const operatorProcedure=protectedProcedure.use(({ctx,next})=>{
  if(ctx.user.role==='viewer')throw new TRPCError({code:'FORBIDDEN',message:'Tu permiso es de consulta; no permite registrar movimientos.'});
  return next({ctx});
});
