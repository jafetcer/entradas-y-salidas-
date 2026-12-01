import { beforeEach,describe,it,expect,vi } from 'vitest';
import { createHash } from 'node:crypto';
import { materialRouter } from './routers/material';
import { getDb } from './db';
import type { TrpcContext } from './_core/context';
vi.mock('./_core/env',()=>({ENV:{ownerOpenId:'owner'}}));
vi.mock('./db',()=>({getDb:vi.fn()}));
const input={id:'11111111-1111-4111-8111-111111111111',equipmentId:1,version:0,direction:'SALIDA' as const,destinationId:10,technicianId:20,notes:'',source:'scanner' as const,confirmed:true as const};
const ctx:TrpcContext={user:{id:1,openId:'owner',name:'Responsable',email:null,role:'admin',loginMethod:'manus',createdAt:new Date(),updatedAt:new Date(),lastSignedIn:new Date()},req:{protocol:'https',headers:{}} as TrpcContext['req'],res:{} as TrpcContext['res']};
let reads:unknown[][],changes:Record<string,unknown>[],inserts:Record<string,unknown>[],affected:number,db:any;
function current(state='unknown',version=0){return{id:1,code:'LCP35-001',name:'LCP 3.5 #1',category:'Instrumental',state,version,departureMs:null};}
function resultRow(p=input){return{id:p.id,equipmentId:1,equipmentCode:'LCP35-001',equipmentName:'LCP 3.5 #1',direction:p.direction,occurredMs:1234,destination:'Hospital A',technician:'Técnico A',notes:p.notes,source:p.source,actorOpenId:'owner',actorName:'Responsable',fingerprint:createHash('sha256').update(JSON.stringify({actor:'owner',...p})).digest('hex')};}
beforeEach(()=>{
 reads=[];changes=[];inserts=[];affected=1;
 db={select:()=>({from:()=>({where:()=>({limit:async()=>reads.shift()||[]})})}),insert:()=>({values:async(row:Record<string,unknown>)=>{inserts.push(row);}}),update:()=>({set:(change:Record<string,unknown>)=>{changes.push(change);return{where:()=>({returning:async()=>affected ? [{id:1}] : []})};}}),transaction:vi.fn(async(fn:Function)=>fn(db))};
 vi.mocked(getDb).mockResolvedValue(db);
});
describe('registro atómico de movimientos',()=>{
 it('guarda fecha servidor, actor y salida junto con el nuevo estado',async()=>{reads=[[],[current()],[{id:20,name:'Técnico A'}],[{id:10,name:'Hospital A'}]];const r=await materialRouter.createCaller(ctx).record(input);expect(r.recovered).toBe(false);expect(inserts).toHaveLength(1);expect(inserts[0].actorOpenId).toBe('owner');expect(Number(inserts[0].occurredMs)).toBeGreaterThan(0);expect(changes[0].state).toBe('outside');expect(changes[0].version).toBe(1);expect(db.transaction).toHaveBeenCalledOnce();});
 it('recupera un UUID existente sin insertar ni cambiar estado otra vez',async()=>{reads=[[resultRow()]];const r=await materialRouter.createCaller(ctx).record(input);expect(r.recovered).toBe(true);expect(inserts).toHaveLength(0);expect(changes).toHaveLength(0);expect(db.transaction).not.toHaveBeenCalled();});
 it('rechaza reutilizar un UUID con observaciones diferentes',async()=>{reads=[[resultRow()]];await expect(materialRouter.createCaller(ctx).record({...input,notes:'otro movimiento'})).rejects.toThrow('otro movimiento');expect(inserts).toHaveLength(0);});
 it('bloquea versiones obsoletas entre dos dispositivos',async()=>{reads=[[],[current('warehouse',1)],[]];await expect(materialRouter.createCaller(ctx).record(input)).rejects.toThrow('cambió');expect(inserts).toHaveLength(0);});
 it('bloquea segunda salida aunque el cliente envíe una versión actual',async()=>{reads=[[],[current('outside')],[]];await expect(materialRouter.createCaller(ctx).record(input)).rejects.toThrow('salida activa');expect(inserts).toHaveLength(0);});
 it('no permite un técnico que no exista en configuración',async()=>{reads=[[],[current()],[],[]];await expect(materialRouter.createCaller(ctx).record(input)).rejects.toThrow('técnico');expect(inserts).toHaveLength(0);});
 it('retorno limpia fecha salida, destino y técnico del estado actual',async()=>{reads=[[],[current('outside')],[{id:20,name:'Técnico A'}]];await materialRouter.createCaller(ctx).record({...input,direction:'ENTRADA',destinationId:null});expect(changes[0]).toMatchObject({state:'warehouse',departureMs:null,destination:null,technician:null});expect(inserts[0].destination).toBe('Almacén Central');});
 it('conflicto compare-and-swap no devuelve un guardado exitoso',async()=>{affected=0;reads=[[],[current()],[{id:20,name:'Técnico A'}],[{id:10,name:'Hospital A'}],[]];await expect(materialRouter.createCaller(ctx).record(input)).rejects.toThrow('Otro registro');});
 it('si la respuesta del commit se pierde recupera el movimiento exacto',async()=>{db.transaction=vi.fn(async()=>{throw new Error('timeout después de commit');});reads=[[],[resultRow()]];const r=await materialRouter.createCaller(ctx).record(input);expect(r.recovered).toBe(true);});
});
