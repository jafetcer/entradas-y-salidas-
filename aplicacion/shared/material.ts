export const OPERATION_TIMEZONE = 'America/Mexico_City';
export type Direction = 'SALIDA' | 'ENTRADA';
export type CaptureSource = 'scanner' | 'camera' | 'photo' | 'manual';
export function normalizeName(value:string) {return value.normalize('NFD').replace(/[\u0300-\u036f\s]/g,'').toUpperCase();}
export function dayKey(ms:number) {return new Intl.DateTimeFormat('en-CA',{timeZone:OPERATION_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));}
export function daysOutside(departure:number|null,now=Date.now()) {
  if(departure===null)return null;
  const ordinal=(ms:number)=> {const [y,m,d]=dayKey(ms).split('-').map(Number);return Date.UTC(y,m-1,d)/86400000;};
  return Math.max(0,ordinal(now)-ordinal(departure));
}
export function equipmentStatus(state:'unknown'|'warehouse'|'outside',departure:number|null,now=Date.now()) {
  if(state==='unknown')return {label:'Por confirmar',tone:'unknown' as const,days:null};
  if(state==='warehouse')return {label:'En almacén',tone:'warehouse' as const,days:null};
  const days=daysOutside(departure,now);
  if(days===null)return {label:'Revisar fecha',tone:'alert' as const,days:null};
  if(days>=30)return {label:'Retorno prioritario',tone:'alert' as const,days};
  if(days>=20)return {label:'Coordinar retorno',tone:'warning' as const,days};
  return {label:'Fuera del almacén',tone:'outside' as const,days};
}
export function assertDirection(state:'unknown'|'warehouse'|'outside',direction:Direction) {
  if(state==='outside' && direction==='SALIDA')throw new Error('Este equipo ya tiene una salida activa. Registra su retorno antes de darle otra salida.');
  if(state==='warehouse' && direction==='ENTRADA')throw new Error('Este equipo ya está registrado en almacén. No se puede registrar un segundo retorno.');
}
export function normalizeScannedCode(raw:string) {
  const value=raw.trim();
  // Las etiquetas generadas contienen exclusivamente el código interno.
  if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/.test(value))throw new Error('El código leído no es una etiqueta de este catálogo. Usa un QR o código de barras con el código interno.');
  return value.toUpperCase();
}
