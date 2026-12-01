import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { databaseConnection } from "../shared/databaseConnection";

let phase = "Configuración";

function errorCodes(error: unknown): string[] {
  if (!(error instanceof Error)) return [];
  const code: unknown = "code" in error ? error.code : undefined;
  const own = typeof code === "string" && /^[A-Z0-9_]{2,48}$/.test(code) ? [code] : [];
  const nested = error instanceof AggregateError ? error.errors : [];
  return [...own, ...nested.flatMap(errorCodes), ...errorCodes(error.cause)];
}

const hints: Record<string, string> = {
  DB_URL_MISSING: "Completa DATABASE_URL en Render.",
  DB_URL_INVALID: "Usa la cadena postgresql:// de Connect → Session pooler en Supabase.",
  DB_CA_MISSING: "Completa DATABASE_CA_CERT con el certificado CA de Supabase.",
  DB_CA_INVALID: "Pega el certificado PEM completo, incluyendo BEGIN CERTIFICATE y END CERTIFICATE.",
  "28P01": "Revisa el usuario y la contraseña de la base de datos en DATABASE_URL.",
  "28000": "Revisa el usuario del Session pooler y los permisos de conexión en Supabase.",
  "3D000": "Revisa el nombre de la base de datos en DATABASE_URL.",
  "42501": "La cuenta de PostgreSQL necesita permiso para crear el esquema y las tablas.",
  ENETUNREACH: "Usa Session pooler (puerto 5432) en lugar de Direct connection.",
  ENOTFOUND: "Revisa el servidor indicado en la cadena de conexión.",
  CONNECT_TIMEOUT: "Verifica que Supabase esté activo y usa la cadena del Session pooler.",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Revisa que DATABASE_CA_CERT corresponda a este proyecto de Supabase.",
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: "Revisa que DATABASE_CA_CERT corresponda a este proyecto de Supabase.",
  ERR_TLS_CERT_ALTNAME_INVALID: "Usa el servidor exacto que indica Supabase en Connect.",
};

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw Object.assign(new Error("Falta DATABASE_URL."), { code: "DB_URL_MISSING" });
  const { url, ...options } = databaseConnection(connectionString);
  const client = postgres(url, { ...options, max: 1, prepare: false });
  try {
    phase = "Conexión a PostgreSQL";
    await client`select pg_advisory_lock(8731204)`;
    phase = "Migraciones de PostgreSQL";
    await migrate(drizzle(client), {
      migrationsFolder: "./drizzle/postgres",
      migrationsSchema: "control_material_migrations",
    });
    console.log("Migraciones de Control de Material aplicadas.");
  } finally {
    await client.end();
  }
}

main().catch(error => {
  // Never print driver messages, the connection string or SQL parameters.
  const codes = [...new Set(errorCodes(error))];
  const hint = codes.map(code => hints[code]).find(Boolean);
  console.error(`Falló ${phase}${codes.length ? ` (${codes.join(", ")})` : ""}. ${hint ?? "Revisa la conexión y los permisos de PostgreSQL."}`);
  process.exitCode = 1;
});
