import {z} from 'zod';
import {TRPCError} from '@trpc/server';
import type {SupabaseClient, PostgrestError} from '@supabase/supabase-js';
import {router,protectedProcedure,adminProcedure,operatorProcedure} from '../trpc.js';
import {dayKey} from '../../shared/material.js';
import type {Equipment,Movement,OperationOption} from '../../shared/models.js';
export const movementInput=z.object({id:z.string().uuid(),equipmentId:z.number().int().positive(),version:z.number().int().nonnegative(),direction:z.enum(['SALIDA','ENTRADA']),destinationId:z.number().int().positive().nullable(),technicianId:z.number().int().positive(),notes:z.string().trim().max(1000).default(''),source:z.enum(['scanner','camera','photo','manual']),confirmed:z.literal(true)});
export type MovementInput=z.infer<typeof movementInput>;
export function databaseError(error:PostgrestError):never {
  const code=error.code==='42501'?'FORBIDDEN':error.code==='23505'||error.code==='40001'?'CONFLICT':error.code==='P0002'?'NOT_FOUND':error.code==='22023'||error.code==='23514'||error.code==='22P02'?'BAD_REQUEST':'INTERNAL_SERVER_ERROR';
  const message=code==='INTERNAL_SERVER_ERROR'?'No se pudo confirmar el guardado. Conserva el intento y pulsa Verificar registro para recuperarlo sin duplicar.':error.message;
  throw new TRPCError({code,message});
}
// Paginación explícita: Supabase limita las respuestas por página. Nunca ocultar registros al exportar.
async function readAll<T>(db:SupabaseClient,table:string,columns:string,sort:string):Promise<T[]> {
  const rows:T[]=[]; const size=500;
  for(let offset=0;;offset+=size){
    let q=db.from(table).select(columns).order(sort,{ascending:sort!=='occurredMs'});
    if(sort==='occurredMs')q=q.order('id',{ascending:false});
    const {data,error}=await q.range(offset,offset+size-1);
    if(error)databaseError(error);
    rows.push(...data as T[]); if(data.length<size)return rows;
  }
}
const equipmentColumns='id,code,name,normalizedName,category,state,departureMs,destination,technician,version,createdMs';
const optionColumns='id,kind,name,normalizedName';
const movementColumns='id,equipmentId,equipmentName,equipmentCode,direction,occurredMs,destination,technician,notes,source,actorOpenId,actorName,fingerprint';
export const materialRouter=router({
  snapshot:protectedProcedure.query(async({ctx})=>{
    const [items,options]=await Promise.all([readAll<Equipment>(ctx.db,'material_equipment',equipmentColumns,'id'),readAll<OperationOption>(ctx.db,'material_options',optionColumns,'id')]);
    return {items,options,serverMs:Date.now(),historyImported:false};
  }),
  history:protectedProcedure.input(z.object({date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).default({})).query(async({ctx,input})=>{
    const rows=await readAll<Movement>(ctx.db,'material_movements',movementColumns,'occurredMs');return input.date?rows.filter(r=>dayKey(r.occurredMs)===input.date):rows;
  }),
  addOption:adminProcedure.input(z.object({kind:z.enum(['destination','technician']),name:z.string().trim().min(2).max(200)})).mutation(async({ctx,input})=>{
    const {error}=await ctx.db.rpc('material_add_option',{p_kind:input.kind,p_name:input.name});if(error)databaseError(error);return {ok:true};
  }),
  addEquipment:adminProcedure.input(z.object({code:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/),name:z.string().trim().min(2).max(250),category:z.string().trim().min(2).max(120)})).mutation(async({ctx,input})=>{
    const {error}=await ctx.db.rpc('material_add_equipment',{p_code:input.code.toUpperCase(),p_name:input.name,p_category:input.category});if(error)databaseError(error);return {ok:true};
  }),
  record:operatorProcedure.input(movementInput).mutation(async({ctx,input})=>{
    const {data,error}=await ctx.db.rpc('material_record',{p_input:input});if(error)databaseError(error);return data as Movement&{recovered:boolean};
  }),
});
