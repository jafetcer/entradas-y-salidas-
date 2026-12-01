import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { databaseConnection } from "../shared/databaseConnection";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta DATABASE_URL.");
  const { url, ...options } = databaseConnection(connectionString);
  const client = postgres(url, { ...options, max: 1, prepare: false });
  try {
    await client`select pg_advisory_lock(8731204)`;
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
  // Driver errors can contain connection details or SQL values.
  const code = error && typeof error.code === "string" ? ` (${error.code})` : "";
  console.error(`No se pudieron aplicar las migraciones${code}. Revisa la conexión y los permisos de PostgreSQL.`);
  process.exitCode = 1;
});
