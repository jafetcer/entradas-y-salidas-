import 'dotenv/config';
import { describe,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { eq,and } from 'drizzle-orm';
import { getDb } from './db';
import { equipment,movements } from '../drizzle/schema';

describe.skipIf(!process.env.DATABASE_URL)('transacción real: fixtures revertidos, sin movimientos ficticios conservados',()=>{
  it('insert/update se revierten juntos y compare-and-swap impide versión obsoleta',async()=>{
    const db=await getDb();expect(db).not.toBeNull();if(!db)return;
    const code='TEST-'+randomUUID().slice(0,8),id=randomUUID(),sentinel='ROLLBACK_VALIDACION_CONTROL';
    await expect(db.transaction(async tx=>{
      await tx.insert(equipment).values({code,name:code,normalizedName:code,category:'Prueba transaccional temporal',createdMs:Date.now()});
      const [e]=await tx.select().from(equipment).where(eq(equipment.code,code)).limit(1);expect(e.state).toBe('unknown');
      await tx.insert(movements).values({id,equipmentId:e.id,equipmentName:e.name,equipmentCode:e.code,direction:'SALIDA',occurredMs:Date.now(),destination:'Fixture revertido',technician:'Fixture revertido',notes:'No se conserva; rollback intencional',source:'manual',actorOpenId:'test',actorName:'test',fingerprint:'test'});
      const first=await tx.update(equipment).set({state:'outside',version:1}).where(and(eq(equipment.id,e.id),eq(equipment.version,0))).returning({id:equipment.id});
      expect(first).toHaveLength(1);
      const stale=await tx.update(equipment).set({state:'warehouse',version:1}).where(and(eq(equipment.id,e.id),eq(equipment.version,0))).returning({id:equipment.id});
      expect(stale).toHaveLength(0);
      throw new Error(sentinel);
    })).rejects.toThrow(sentinel);
    expect(await db.select().from(equipment).where(eq(equipment.code,code))).toHaveLength(0);
    expect(await db.select().from(movements).where(eq(movements.id,id))).toHaveLength(0);
  });
});
