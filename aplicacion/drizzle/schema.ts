import { integer, pgSchema, text, timestamp, varchar, bigint, uniqueIndex, index } from "drizzle-orm/pg-core";
import { profiles } from "../shared/access";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const material = pgSchema("control_material");
export const userRole = material.enum("user_role", ["user", "admin"]);
export const equipmentState = material.enum("equipment_state", ["unknown", "warehouse", "outside"]);
export const movementDirection = material.enum("movement_direction", ["SALIDA", "ENTRADA"]);
export const captureSource = material.enum("capture_source", ["scanner", "camera", "photo", "manual"]);
export const optionKind = material.enum("option_kind", ["destination", "technician"]);
export const accessProfile = material.enum("access_profile", profiles);

export const users = material.table("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: userRole("role").default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const equipment = material.table('equipment', {
  id: integer('id').generatedByDefaultAsIdentity().primaryKey(),
  code: varchar('code',{length:40}).notNull().unique(),
  name: varchar('name',{length:250}).notNull(),
  normalizedName: varchar('normalizedName',{length:250}).notNull().unique(),
  category: varchar('category',{length:120}).notNull(),
  state: equipmentState('state').default('unknown').notNull(),
  departureMs: bigint('departureMs',{mode:'number'}),
  destination: varchar('destination',{length:200}),
  technician: varchar('technician',{length:200}),
  version: integer('version').default(0).notNull(),
  createdMs: bigint('createdMs',{mode:'number'}).notNull(),
});

export const movements = material.table('movements', {
  id: varchar('id',{length:36}).primaryKey(),
  equipmentId: integer('equipmentId').notNull(),
  equipmentName: varchar('equipmentName',{length:250}).notNull(),
  equipmentCode: varchar('equipmentCode',{length:40}).notNull(),
  direction: movementDirection('direction').notNull(),
  occurredMs: bigint('occurredMs',{mode:'number'}).notNull(),
  destination: varchar('destination',{length:200}).notNull(),
  technician: varchar('technician',{length:200}).notNull(),
  notes: text('notes').notNull(),
  source: captureSource('source').notNull(),
  actorOpenId: varchar('actorOpenId',{length:64}).notNull(),
  actorName: varchar('actorName',{length:200}).notNull(),
  fingerprint: varchar('fingerprint',{length:64}).notNull(),
});

export const operationOptions = material.table('operationOptions', {
  id: integer('id').generatedByDefaultAsIdentity().primaryKey(),
  kind: optionKind('kind').notNull(),
  name: varchar('name',{length:200}).notNull(),
  normalizedName: varchar('normalizedName',{length:200}).notNull(),
}, t=>[uniqueIndex('option_kind_name').on(t.kind,t.normalizedName)]);

export const accessAccounts = material.table("accessAccounts", {
  userId: integer("userId").primaryKey().references(() => users.id),
  keyHash: varchar("keyHash", { length: 64 }).notNull().unique(),
  profile: accessProfile("profile").notNull(),
});

export const accessSessions = material.table("accessSessions", {
  tokenHash: varchar("tokenHash", { length: 64 }).primaryKey(),
  userId: integer("userId").notNull().references(() => accessAccounts.userId, { onDelete: "cascade" }),
  expiresMs: bigint("expiresMs", { mode: "number" }).notNull(),
}, table => [index("access_sessions_expiry").on(table.expiresMs)]);
