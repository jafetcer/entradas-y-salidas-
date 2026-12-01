import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, eq, desc, asc } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { router, protectedProcedure } from '../_core/trpc';
import { ENV } from '../_core/env';
import { getDb } from '../db';
import { equipment, movements, operationOptions } from '../../drizzle/schema';
import { initialEquipment } from '../../shared/catalog';
import { normalizeName, assertDirection, dayKey } from '../../shared/material';

export const ownerProcedure = protectedProcedure.use(({ctx,next})=>{
  if(ctx.user.openId!==ENV.ownerOpenId)throw new TRPCError({code:'FORBIDDEN',message:'Acceso privado. La cuenta administradora debe autorizar el acceso antes de usar este control.'});
  return next({ctx});
});
async function dbRequired() {const db=await getDb();if(!db)throw new TRPCError({code:'INTERNAL_SERVER_ERROR',message:'No se pudo conectar con el registro. No se confirmó ningún movimiento.'});return db;}
async function ensureCatalog() {
  const db=await dbRequired();
  const first=await db.select({id:equipment.id}).from(equipment).limit(1);
  if(!first.length)await db.insert(equipment).ignore().values(initialEquipment.map(e=>({...e,normalizedName:normalizeName(e.name),createdMs:Date.now(),state:'unknown' as const})));
  return db;
}
export const movementInput=z.object({
  id:z.string().uuid(),equipmentId:z.number().int().positive(),version:z.number().int().nonnegative(),
  direction:z.enum(['SALIDA','ENTRADA']),destinationId:z.number().int().positive().nullable(),
  technicianId:z.number().int().positive(),notes:z.string().trim().max(1000).default(''),
  source:z.enum(['scanner','camera','photo','manual']),confirmed:z.literal(true),
});
export type MovementInput=z.infer<typeof movementInput>;
function fingerprint(p:MovementInput,actor:string) {return createHash('sha256').update(JSON.stringify({actor,...p})).digest('hex');}

export const materialRouter=router({
  snapshot:ownerProcedure.query(async()=>{
    const db=await ensureCatalog();
    const [items,options]=await Promise.all([db.select().from(equipment).orderBy(asc(equipment.id)),db.select().from(operationOptions).orderBy(asc(operationOptions.name))]);
    return {items,options,serverMs:Date.now(),historyImported:false};
  }),
  history:ownerProcedure.input(z.object({date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).default({})).query(async({input})=>{
    const db=await dbRequired();
    // Sin paginación oculta: exportar/consultar devuelve todos los registros guardados.
    const all=await db.select().from(movements).orderBy(desc(movements.occurredMs));
    return input.date?all.filter(m=>dayKey(m.occurredMs)===input.date):all;
  }),
  addOption:ownerProcedure.input(z.object({kind:z.enum(['destination','technician']),name:z.string().trim().min(2).max(200)})).mutation(async({input})=>{
    const db=await dbRequired();
    try {await db.insert(operationOptions).values({...input,normalizedName:normalizeName(input.name)});}
    catch {throw new TRPCError({code:'CONFLICT',message:'Ese nombre ya está en la lista, o no se pudo guardar. Actualiza y comprueba la lista.'});}
    return {ok:true};
  }),
  addEquipment:ownerProcedure.input(z.object({code:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/),name:z.string().trim().min(2).max(250),category:z.string().trim().min(2).max(120)})).mutation(async({input})=>{
    const db=await ensureCatalog();
    try {await db.insert(equipment).values({...input,code:input.code.toUpperCase(),normalizedName:normalizeName(input.name),createdMs:Date.now()});}
    catch {throw new TRPCError({code:'CONFLICT',message:'El nombre o código ya existe, o no se pudo guardar. No se fusionaron equipos.'});}
    return {ok:true};
  }),
  record:ownerProcedure.input(movementInput).mutation(async({ctx,input})=>{
    const db=await dbRequired(),hash=fingerprint(input,ctx.user.openId);
    const recover=async()=>{
      const [prior]=await db.select().from(movements).where(eq(movements.id,input.id)).limit(1);
      if(!prior)return null;
      if(prior.fingerprint!==hash)throw new TRPCError({code:'CONFLICT',message:'Este identificador ya tiene otro movimiento. No reutilices una solicitud con datos distintos.'});
      return {...prior,recovered:true};
    };
    const prior=await recover();if(prior)return prior;
    try {
      return await db.transaction(async(tx)=>{
        const [current]=await tx.select().from(equipment).where(eq(equipment.id,input.equipmentId)).limit(1);
        if(!current)throw new TRPCError({code:'NOT_FOUND',message:'Equipo no encontrado. Actualiza el catálogo.'});
        if(current.version!==input.version)throw new TRPCError({code:'CONFLICT',message:'El estado de este equipo cambió. Actualiza y revisa su último movimiento.'});
        try {assertDirection(current.state,input.direction);}catch(e){throw new TRPCError({code:'BAD_REQUEST',message:(e as Error).message});}
        const [tech]=await tx.select().from(operationOptions).where(and(eq(operationOptions.id,input.technicianId),eq(operationOptions.kind,'technician'))).limit(1);
        if(!tech)throw new TRPCError({code:'BAD_REQUEST',message:'Selecciona un técnico de la configuración.'});
        let destination='Almacén Central';
        if(input.direction==='SALIDA') {
          if(input.destinationId===null)throw new TRPCError({code:'BAD_REQUEST',message:'Selecciona el hospital o destino de la salida.'});
          const [dest]=await tx.select().from(operationOptions).where(and(eq(operationOptions.id,input.destinationId),eq(operationOptions.kind,'destination'))).limit(1);
          if(!dest)throw new TRPCError({code:'BAD_REQUEST',message:'Destino no encontrado en configuración.'});destination=dest.name;
        }
        const occurredMs=Date.now();
        const row={id:input.id,equipmentId:current.id,equipmentName:current.name,equipmentCode:current.code,direction:input.direction,occurredMs,destination,technician:tech.name,notes:input.notes,source:input.source,actorOpenId:ctx.user.openId,actorName:(ctx.user.name||'Administrador').slice(0,200),fingerprint:hash};
        await tx.insert(movements).values(row);
        // Compare-and-swap: dos dispositivos no pueden sobrescribir el mismo estado.
        const result=await tx.update(equipment).set({state:input.direction==='SALIDA'?'outside':'warehouse',departureMs:input.direction==='SALIDA'?occurredMs:null,destination:input.direction==='SALIDA'?destination:null,technician:input.direction==='SALIDA'?tech.name:null,version:current.version+1}).where(and(eq(equipment.id,current.id),eq(equipment.version,input.version)));
        if(result[0].affectedRows!==1)throw new TRPCError({code:'CONFLICT',message:'Otro registro actualizó este equipo. Revisa su estado antes de continuar.'});
        return {...row,recovered:false};
      });
    }catch(e){
      // Si el commit llegó pero la respuesta se perdió, recuperar sin duplicar.
      const committed=await recover();if(committed)return committed;
      if(e instanceof TRPCError)throw e;
      throw new TRPCError({code:'INTERNAL_SERVER_ERROR',message:'No se pudo confirmar el guardado. Conserva este intento y pulsa Verificar registro para recuperarlo sin duplicar.'});
    }
  }),
});
