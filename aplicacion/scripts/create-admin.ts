import "dotenv/config";
import { createAccess } from "../server/_core/access";

async function main() {
  const name = process.argv.slice(2).join(" ").trim();
  if (name.length < 2 || name.length > 200) {
    console.error("Uso: pnpm access:admin Nombre del administrador");
    process.exit(1);
  }
  console.log(await createAccess(name, "admin"));
  process.exit(0);
}

main().catch(() => {
  console.error("No se pudo crear la cuenta. Comprueba la conexión y las migraciones.");
  process.exit(1);
});
