# Control de material quirúrgico

Aplicación de control de custodia para registrar salidas y retornos de equipos físicos. React/Vite + TypeScript + tRPC en Vercel; base PostgreSQL y autenticación de Supabase. Esta copia externa no depende de Manus OAuth ni de MySQL.

## Operación

Entra con tu correo autorizado. En Configuración agrega hospitales/destinos y técnicos reales. Los 39 equipos iniciales se crean **Por confirmar**: el catálogo no demuestra su ubicación física. Selecciona Dar salida o Registrar retorno; identifica el set con pistola lectora HID, cámara, foto QR o desplegable; revisa destino/técnico y confirma. Leer un código no guarda automáticamente un movimiento.

La base bloquea salidas consecutivas sin retorno y retornos duplicados. Una transacción PostgreSQL mantiene sincronizados el estado y el historial. Los UUID, bloqueos de fila, versión de equipo y huella de solicitud permiten recuperar respuestas perdidas sin duplicar. Si no se confirmó el guardado, usa Verificar registro, no captures un nuevo intento.

El historial diario usa America/Mexico_City; el almacenamiento usa milisegundos UTC calculados en servidor. Verde indica custodia en almacén. Azul: fuera menos de 20 días; ámbar: 20–29; rojo: 30 o más. Esos colores **no certifican esterilidad**. El retorno queda sujeto a revisión y liberación según procedimiento autorizado. No registrar datos de pacientes. Los biomateriales precargados son identidades del catálogo; no hay control de cantidades, lotes ni consumos.

Cada set necesita un código único. En Equipos y etiquetas se imprimen QR y Code128. Coloca la etiqueta únicamente en el soporte autorizado; una etiqueta común no está validada para esterilización. La cámara necesita HTTPS y permiso del usuario. La aplicación requiere internet; no promete registros offline.

## Despliegue desde GitHub

1. Importa este repositorio en Vercel. Configura Vite, Node 22, `pnpm install --frozen-lockfile`, build `pnpm run build`, salida `dist/public`. `vercel.json` define la función `/api/trpc` y las rutas React.
2. Configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Vercel. Son valores públicos; nunca uses una service_role key en el navegador. El backend usa el token real de cada usuario y no usa un secreto que ignore permisos.
3. Aplica `supabase/migration.sql` una sola vez con Supabase migrations o SQL Editor como postgres. No ejecutar encima de otro esquema sin revisar. Crea tablas propias, RPC, RLS e inventario inicial; no migra el historial de Google Sheets ni el de otra aplicación.
4. En Supabase Authentication > URL Configuration, establece Site URL y Redirect URLs a tu URL HTTPS de producción. La confirmación de cuenta debe mantenerse habilitada. El correo predeterminado de Supabase tiene restricciones; para invitar más usuarios configure SMTP o use la administración de Authentication.
5. Autoriza previamente el correo del propietario en `public.material_access` desde una sesión administradora de Supabase. La allowlist no es pública y no se incluye en este repositorio. Registrar una cuenta no la convierte en administrador. Roles: admin configura y registra; operator registra; viewer consulta. Los permisos se verifican también dentro de PostgreSQL y se exige correo confirmado.
6. Usa Primer acceso > Activar mi cuenta, elige contraseña y confirma el correo. O crea/invita una cuenta con la consola administrativa de Supabase y entra. No comparta contraseñas entre técnicos; seleccionar el nombre de un técnico no autentica su identidad.

Los pushes a main deben desplegarse desde el proyecto Git-linked de Vercel. No almacenar `.env`, sesiones, dumps ni correos privados en GitHub. La URL pública muestra el login; no abre registros a visitantes. `/api/health` indica configuración, no sustituye una prueba de acceso autenticado.

## Desarrollo y pruebas

```bash
pnpm install
cp .env.example .env.local
pnpm dev
# En otra terminal, cargar las mismas dos variables públicas:
pnpm dev:api
pnpm check
pnpm test
pnpm build
```

El frontend local usa puerto 3001 y envía `/api` al servidor de pruebas 3002. Las funciones api son las mismas utilizadas en Vercel. Las pruebas SQL locales están en tests/sql: no ejecutar mocks de auth contra un Supabase real. El archivo SQL de migración es la fuente de verdad del esquema PostgreSQL.

## Alcance de datos

Se conserva el catálogo original de 39 identidades y códigos. No se importó ni sincronizó historial anterior; confirme inventario físico antes de empezar. No se borró ni modificó la aplicación original ni Google Sheets. Para compartir acceso de consulta, autoriza individualmente un correo con role viewer y solicita que active su cuenta.
