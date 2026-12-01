import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, bigint, uniqueIndex, index } from "drizzle-orm/mysql-core";
import { profiles } from "../shared/access";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const equipment = mysqlTable('equipment', {
  id: int('id').autoincrement().primaryKey(),
  code: varchar('code',{length:40}).notNull().unique(),
  name: varchar('name',{length:250}).notNull(),
  normalizedName: varchar('normalizedName',{length:250}).notNull().unique(),
  category: varchar('category',{length:120}).notNull(),
  state: mysqlEnum('state',['unknown','warehouse','outside']).default('unknown').notNull(),
  departureMs: bigint('departureMs',{mode:'number'}),
  destination: varchar('destination',{length:200}),
  technician: varchar('technician',{length:200}),
  version: int('version').default(0).notNull(),
  createdMs: bigint('createdMs',{mode:'number'}).notNull(),
});

export const movements = mysqlTable('movements', {
  id: varchar('id',{length:36}).primaryKey(),
  equipmentId: int('equipmentId').notNull(),
  equipmentName: varchar('equipmentName',{length:250}).notNull(),
  equipmentCode: varchar('equipmentCode',{length:40}).notNull(),
  direction: mysqlEnum('direction',['SALIDA','ENTRADA']).notNull(),
  occurredMs: bigint('occurredMs',{mode:'number'}).notNull(),
  destination: varchar('destination',{length:200}).notNull(),
  technician: varchar('technician',{length:200}).notNull(),
  notes: text('notes').notNull(),
  source: mysqlEnum('source',['scanner','camera','photo','manual']).notNull(),
  actorOpenId: varchar('actorOpenId',{length:64}).notNull(),
  actorName: varchar('actorName',{length:200}).notNull(),
  fingerprint: varchar('fingerprint',{length:64}).notNull(),
});

export const operationOptions = mysqlTable('operationOptions', {
  id: int('id').autoincrement().primaryKey(),
  kind: mysqlEnum('kind',['destination','technician']).notNull(),
  name: varchar('name',{length:200}).notNull(),
  normalizedName: varchar('normalizedName',{length:200}).notNull(),
}, t=>[uniqueIndex('option_kind_name').on(t.kind,t.normalizedName)]);

export const accessAccounts = mysqlTable("accessAccounts", {
  userId: int("userId").primaryKey().references(() => users.id),
  keyHash: varchar("keyHash", { length: 64 }).notNull().unique(),
  profile: mysqlEnum("profile", profiles).notNull(),
});

export const accessSessions = mysqlTable("accessSessions", {
  tokenHash: varchar("tokenHash", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => accessAccounts.userId, { onDelete: "cascade" }),
  expiresMs: bigint("expiresMs", { mode: "number" }).notNull(),
}, table => [index("access_sessions_expiry").on(table.expiresMs)]);
