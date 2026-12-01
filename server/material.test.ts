import {describe,it,expect,vi} from 'vitest';
import {appRouter} from './routers';
import type {Context} from './trpc';
import {movementInput} from './routers/material';
import {assertDirection,dayKey,daysOutside,equipmentStatus,normalizeName,normalizeScannedCode} from '../shared/material';
const data={id:'18d7dc14-7f39-4bfb-a9f4-1f553c0731cd',equipmentId:1,version:0,direction:'SALIDA' as const,destinationId:1,technicianId:2,notes:'',source:'manual' as const,confirmed:true as const};
function context(role:'admin'|'operator'|'viewer'|null,user=true){return {db:{rpc:vi.fn().mockResolvedValue({data:{...data,recovered:false},error:null})},user:user?{id:'b34de130-baba-4a1e-a263-0dd7430632f8',openId:'b34de130-baba-4a1e-a263-0dd7430632f8',email:'test@example.invalid',name:'Test',role}:null} as unknown as Context;}
describe('privacidad y permisos',()=>{
  it('bloquea consultas anónimas',async()=>{await expect(appRouter.createCaller(context(null,false)).material.snapshot()).rejects.toMatchObject({code:'UNAUTHORIZED'});});
  it('bloquea cuentas sin permiso',async()=>{await expect(appRouter.createCaller(context(null)).material.history({})).rejects.toMatchObject({code:'FORBIDDEN'});});
  it('no permite movimientos a un lector',async()=>{await expect(appRouter.createCaller(context('viewer')).material.record(data)).rejects.toMatchObject({code:'FORBIDDEN'});});
  it('no permite catálogo a operador',async()=>{await expect(appRouter.createCaller(context('operator')).material.addOption({kind:'technician',name:'Técnico prueba'})).rejects.toMatchObject({code:'FORBIDDEN'});});
  it('pasa el UUID original a RPC sin fecha ni actor inventado',async()=>{const ctx=context('operator');await appRouter.createCaller(ctx).material.record(data);expect(ctx.db.rpc).toHaveBeenCalledWith('material_record',{p_input:data});});
  it('autoriza opciones solo admin',async()=>{await expect(appRouter.createCaller(context('admin')).material.addOption({kind:'destination',name:'Hospital prueba'})).resolves.toEqual({ok:true});});
});
describe('solicitudes',()=>{
  for(const [name,patch] of Object.entries({confirmación:{confirmed:false},uuid:{id:'x'},version:{version:-1},equipo:{equipmentId:0},técnico:{technicianId:0},fuente:{source:'unknown'},notas:{notes:'x'.repeat(1001)}}))it('rechaza '+name,()=>expect(movementInput.safeParse({...data,...patch}).success).toBe(false));
  it('permite retorno con destino nulo',()=>expect(movementInput.safeParse({...data,direction:'ENTRADA',destinationId:null}).success).toBe(true));
});
describe('trazabilidad y alertas',()=>{
  it('bloquea una salida activa',()=>expect(()=>assertDirection('outside','SALIDA')).toThrow());
  it('bloquea retorno repetido',()=>expect(()=>assertDirection('warehouse','ENTRADA')).toThrow());
  it('permite inventario desconocido tras confirmación física',()=>expect(()=>assertDirection('unknown','ENTRADA')).not.toThrow());
  it('conserva número y fabricante en normalización',()=>{expect(normalizeName('LCP 5.0 #1TRAUMEX')).not.toBe(normalizeName('LCP 5.0 #1 TRAUFIX'));expect(normalizeName(' radio Distál #1 ')).toBe('RADIODISTAL#1');});
  it('QR contiene solo código interno',()=>{expect(normalizeScannedCode('lcp35-001\r\n')).toBe('LCP35-001');expect(()=>normalizeScannedCode('https://example.com')).toThrow();});
  const departure=Date.parse('2026-11-01T06:00:00Z');
  for(const [days,tone] of [[19,'outside'],[20,'warning'],[29,'warning'],[30,'alert']] as const)it('umbral '+days,()=>expect(equipmentStatus('outside',departure,departure+days*86400000).tone).toBe(tone));
  it('por confirmar no inventa días',()=>expect(equipmentStatus('unknown',null).days).toBeNull());
  it('medianoche de México, no UTC',()=>{expect(dayKey(Date.parse('2026-11-02T05:59:00Z'))).toBe('2026-11-01');expect(daysOutside(departure,Date.parse('2026-11-02T06:00:00Z'))).toBe(1);});
});
