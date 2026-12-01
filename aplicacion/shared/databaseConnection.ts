import { X509Certificate } from "node:crypto";

export function databaseConnection(connectionString: string) {
  let url: URL;
  try {
    url = new URL(connectionString.trim());
    if (
      !["postgresql:", "postgres:"].includes(url.protocol) ||
      !url.hostname ||
      decodeURIComponent(url.password).includes("[YOUR-PASSWORD]")
    ) throw new Error("Cadena de conexión inválida.");
  } catch {
    throw Object.assign(new Error("DATABASE_URL debe ser una conexión PostgreSQL."), { code: "DB_URL_INVALID" });
  }
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
  if (!ca && /\.supabase\.(co|com)$/.test(url.hostname)) {
    throw Object.assign(new Error("Falta el certificado CA de Supabase."), { code: "DB_CA_MISSING" });
  }
  if (ca) {
    try {
      new X509Certificate(ca);
    } catch {
      throw Object.assign(new Error("El certificado CA no es válido."), { code: "DB_CA_INVALID" });
    }
  }
  return {
    url: url.href,
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } as const } : {}),
  };
}
