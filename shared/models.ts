import type { CaptureSource, Direction } from './material.js';
export type AccessRole = 'admin' | 'operator' | 'viewer';
export type Equipment = { id:number; code:string; name:string; normalizedName:string; category:string; state:'unknown'|'warehouse'|'outside'; departureMs:number|null; destination:string|null; technician:string|null; version:number; createdMs:number };
export type OperationOption = { id:number; kind:'destination'|'technician'; name:string; normalizedName:string };
export type Movement = {id:string;equipmentId:number;equipmentName:string;equipmentCode:string;direction:Direction;occurredMs:number;destination:string;technician:string;notes:string;source:CaptureSource;actorOpenId:string;actorName:string;fingerprint:string};
export type AppUser = {id:string;openId:string;email:string;name:string;role:AccessRole|null};
