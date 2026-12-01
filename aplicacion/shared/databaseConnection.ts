export function databaseConnection(connectionString: string) {
  const url = new URL(connectionString);
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("DATABASE_URL debe ser una conexión PostgreSQL.");
  }
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  if (!ca && /\.supabase\.(co|com)$/.test(url.hostname)) {
    throw new Error("DATABASE_CA_CERT es obligatorio para verificar la conexión a Supabase.");
  }
  return {
    url: connectionString,
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } as const } : {}),
  };
}
