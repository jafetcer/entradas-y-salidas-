import { describe,it,expect,vi,beforeEach } from 'vitest';
import { normalizeName,normalizeScannedCode,assertDirection,equipmentStatus,daysOutside,dayKey } from '../shared/material';
import { initialEquipment } from '../shared/catalog';
import { movementInput,ownerProcedure } from './routers/material';
import { router } from './_core/trpc';
import type { TrpcContext } from './_core/context';
vi.mock('./_core/env',()=>({ENV:{ownerOpenId:'owner'}}));

const makeCtx=(id:string|null):TrpcContext=>({user:id?{id:1,openId:id,name:'Responsable',role:'admin',email:null,loginMethod:'manus',createdAt:new Date(),updatedAt:new Date(),lastSignedIn:new Date()}:null,req:{protocol:'https',headers:{}} as TrpcContext['req'],res:{} as TrpcContext['res']});
const secureRouter=router({private:ownerProcedure.query(()=>({ok:true}))});

describe('catálogo y códigos únicos',()=>{
  it('contiene los 39 equipos reales, sin nombres ni códigos equivalentes duplicados',()=>{expect(initialEquipment).toHaveLength(39);expect(new Set(initialEquipment.map(e=>e.code)).size).toBe(39);expect(new Set(initialEquipment.map(e=>normalizeName(e.name))).size).toBe(39);});
  it('concilia variantes de nombres sin confundir números de set',()=>{expect(normalizeName(' LCP 5.0 #1 TRAUMÉX ')).toBe(normalizeName('LCP 5.0 #1TRAUMEX'));expect(normalizeName('LCP 3.5 #1')).not.toBe(normalizeName('LCP 3.5 #2'));});
  it('acepta código interno transmitido por lector y normaliza espacios de borde',()=>expect(normalizeScannedCode(' lcp35-001\r\n')).toBe('LCP35-001'));
  it.each(['https://example.com','<script>','LCP 3.5 #1','', '=IMPORTXML("x")'])('rechaza contenido que no identifica un set: %s',s=>expect(()=>normalizeScannedCode(s)).toThrow());
});
describe('estado logístico y calendario',()=>{
  const now=Date.parse('2026-11-20T18:00:00Z');
  it('no asume almacén sin historial',()=>expect(equipmentStatus('unknown',null,now).label).toBe('Por confirmar'));
  it('distingue ubicación en almacén de salidas activas',()=>{expect(equipmentStatus('warehouse',null,now).days).toBeNull();expect(equipmentStatus('outside',null,now).label).toBe('Revisar fecha');});
  it.each([[0,'outside'],[19,'outside'],[20,'warning'],[29,'warning'],[30,'alert'],[31,'alert']])('clasifica %s días fuera correctamente',(days,tone)=>{const start=now-Number(days)*86400000;expect(equipmentStatus('outside',start,now).tone).toBe(tone);expect(daysOutside(start,now)).toBe(days);});
  it('usa día calendario de México incluso cuando UTC ya cambió de día',()=>{expect(dayKey(Date.parse('2026-11-20T05:30:00Z'))).toBe('2026-11-19');expect(daysOutside(Date.parse('2026-11-20T05:30:00Z'),Date.parse('2026-11-20T06:30:00Z'))).toBe(1);});
  it('no altera la fecha original',()=>{const d=Date.parse('2026-11-20T05:30:00Z');daysOutside(d,now);expect(d).toBe(Date.parse('2026-11-20T05:30:00Z'));});
});
describe('bloqueos y confirmación explícita',()=>{
  it('bloquea la segunda salida',()=>expect(()=>assertDirection('outside','SALIDA')).toThrow('salida activa'));
  it('bloquea el segundo retorno',()=>expect(()=>assertDirection('warehouse','ENTRADA')).toThrow('segundo retorno'));
  it.each([['unknown','SALIDA'],['unknown','ENTRADA'],['warehouse','SALIDA'],['outside','ENTRADA']] as const)('permite %s / %s',(state,direction)=>expect(()=>assertDirection(state,direction)).not.toThrow());
  const p={id:'11111111-1111-4111-8111-111111111111',equipmentId:1,version:0,direction:'SALIDA',destinationId:1,technicianId:2,notes:'',source:'scanner',confirmed:true};
  it('valida solicitud con UUID y versión para proteger reintentos',()=>expect(movementInput.safeParse(p).success).toBe(true));
  it('no registra solo por leer un QR: confirmación física obligatoria',()=>expect(movementInput.safeParse({...p,confirmed:false}).success).toBe(false));
  it('rechaza versiones negativas e identificador vacío',()=>{expect(movementInput.safeParse({...p,version:-1}).success).toBe(false);expect(movementInput.safeParse({...p,id:''}).success).toBe(false);});
});
describe('datos privados',()=>{
  it('permite únicamente al propietario autorizado',async()=>expect(await secureRouter.createCaller(makeCtx('owner')).private()).toEqual({ok:true}));
  it('otro usuario autenticado no puede consultar el control',async()=>expect(secureRouter.createCaller(makeCtx('other')).private()).rejects.toThrow('Acceso privado'));
  it('sin sesión no se pueden consultar datos',async()=>expect(secureRouter.createCaller(makeCtx(null)).private()).rejects.toThrow());
});
