# Control privado de material — Supabase PostgreSQL 17

`migration.sql` es una migración **de instalación única**, preparada para el rol `postgres` de Supabase. No se ejecutó contra Supabase. Aplicarla completa en **una sola transacción**; no ejecutar sentencias sueltas ni reaplicar sobre objetos existentes. Requiere PostgreSQL 17, UTF-8, `auth.users`, `auth.uid()` y los roles estándar `postgres`, `anon`, `authenticated`, `service_role`. No instala extensiones.

El seed reproduce los **39 equipos** de `shared/catalog.ts`: estado `unknown`, versión `0`, `departureMs`, destino y técnico `null`. `createdMs` registra la creación del catálogo, no una salida histórica. No se crean técnicos, destinos, miembros ni movimientos. La administración debe incorporar la allowlist **por un canal SQL privilegiado y privado**, con correo actual confirmado normalizado a minúsculas; no guardar correos personales en la migración o en Git. Con `auth.users` vacío o sin allowlist coincidente, el acceso falla cerrado.

## Contratos

Las tablas `public.material_equipment`, `public.material_options`, `public.material_movements` conservan los nombres **camelCase entre comillas** y los tipos JSON del contrato original. Equipos y opciones usan `integer GENERATED ALWAYS AS IDENTITY`; milisegundos son `bigint` no negativos dentro del rango seguro de JavaScript. `state`, `kind`, `direction` y `source` mantienen sus valores originales mediante CHECK. El `id` de movimiento es UUID (string JSON) y `actorOpenId` es el UUID de `auth.uid()` como texto. `normalizedName` es calculado por la DB: NFD, eliminación de acentos combinantes y espacios ECMAScript, mayúsculas PostgreSQL; no confiar en valores del cliente.

| Función / parámetros Supabase RPC | Permiso y resultado |
| --- | --- |
| `material_access_role()` | Miembro confirmado y activo: `admin`, `operator` o `viewer`; de lo contrario `null`. La identidad se obtiene de `auth.uid()`, correo y confirmación de `auth.users`, nunca de roles/correo/metadata del JWT. |
| `material_record({ p_input })` | Sólo `admin`/`operator`. Devuelve el movimiento plano camelCase más `recovered: boolean`, compatible con el `record` original. |
| `material_add_option({ p_kind, p_name })` | Sólo `admin`; `p_kind` = `destination` / `technician`, nombre trimmed de 2–200 caracteres; devuelve `{ "ok": true }`. Duplicados por `(kind, normalizedName)`. |
| `material_add_equipment({ p_code, p_name, p_category })` | Sólo `admin`; código trimmed/mayúsculas con patrón `[A-Z0-9][A-Z0-9-]{0,39}`, nombre 2–250 y categoría 2–120; devuelve `{ "ok": true }`. Duplicados por nombre normalizado o código. |

`p_input` requiere `id` UUID, `equipmentId` entero positivo, `version` entero no negativo (máximo `2147483646`, para permitir incremento), `direction` = `SALIDA` / `ENTRADA`, `destinationId` entero positivo o `null`, `technicianId` entero positivo, `source` = `scanner` / `camera` / `photo` / `manual`, `confirmed: true`. `notes` es string opcional (default vacío), trimmed y máximo 1000 caracteres. No hay coerción de strings numéricos/bools; se rechazan campos adicionales. El cliente no puede enviar actor, fecha ni fingerprint. Todo técnico y todo destino no nulo deben existir y tener el `kind` correcto; `SALIDA` requiere destino. En `ENTRADA` se guarda el snapshot `Almacén Central` y se limpian los campos externos del equipo.

La RPC calcula `actorName` del correo **actual en `auth.users`**, truncado a 200 caracteres por el contrato original. El tiempo es epoch UTC en milisegundos del servidor. Ningún dato de actor o fecha proviene del cliente.

## Atomicidad y privacidad

La idempotencia usa UUID global y SHA-256 del **jsonb completo recibido más `auth.uid()`**, antes de defaults/trim. Hay advisory lock transaccional derivado del UUID, lock `FOR UPDATE` del equipo y update compare-and-swap por `version`. Reenviar el mismo UUID + mismo jsonb + mismo actor recupera el movimiento sin incrementar versión, incluso si ya cambió el equipo; cambiar cualquier contenido o actor produce conflicto. Preservar exactamente la solicitud para reintentos (incluida presencia de `notes`). Sólo se recupera si el actor todavía tiene permiso de escritura. No reutilizar UUID entre operaciones. Ante `40001`, recargar el estado; no cambiar silenciosamente la versión del mismo intento.

Una salida activa bloquea otra `SALIDA`; un equipo en `warehouse` bloquea otra `ENTRADA`. `unknown` admite la primera entrada o salida. Update de estado e insert histórico ocurren en la misma transacción: un error revierte ambos. CHECK protege campos externos obligatorios en `outside`, campos nulos en `warehouse`/`unknown` y versión coherente. Los índices permiten ordenar historial por `occurredMs DESC, id DESC` y filtrar por equipo. Los milisegundos almacenados son UTC; el día operativo `America/Mexico_City` se calcula al consultar, no modifica el timestamp.

Sólo miembros activos y confirmados pueden SELECT de las tres tablas mediante RLS. No hay políticas de escritura ni grants de INSERT/UPDATE/DELETE/TRUNCATE o secuencias a clientes. `material_access` tiene RLS forzada **sin ninguna política**, ni lectura de la lista por administradores de la aplicación. Se revocan privilegios de `PUBLIC`, `anon`, `authenticated`, `service_role`, después se conceden a `authenticated` únicamente SELECT de las tres tablas y EXECUTE de las tres RPC y el helper de rol. Helpers de normalización no son RPC disponibles al cliente. Las funciones SECURITY DEFINER pertenecen a `postgres`, tienen `search_path = ''` y referencias calificadas. El rol DB `postgres` y otros superusers siguen siendo administración de confianza; no son usuarios de la app.

**Legacy:** antes de crear, la migración falla si hay lecturas concedidas a `anon`/`authenticated` en `equipment`, `movements`, `operationOptions` o `operation_options`, o funciones `material_*` conocidas preexistentes. No altera objetos legacy ajenos ni promete auditar vistas/RPC arbitrarias: antes de aplicar, revisar también endpoints, vistas, funciones con otros nombres, grants heredados y esquema API expuesto. No usar `service_role` en cliente ni mantener lecturas legacy públicas.

## Pruebas locales (nunca producción)

`../tests/sql/atomic.sql` corre con `psql` **como superuser en una base PostgreSQL 17 local vacía y desechable**:

```sh
psql -X -v ON_ERROR_STOP=1 -d BASE_LOCAL_DESECHABLE -f tests/sql/atomic.sql
```

El script inicia `BEGIN`, impide ejecutarse si ya existe esquema `auth` o tablas material, crea fixtures exclusivamente en `material_test_auth`, expone una VIEW `auth.users` simulada y `auth.uid()` de claims de test, y termina en `ROLLBACK`. **No reemplaza helpers de producción, no modifica usuarios reales y no debe ejecutarse contra Supabase aunque `auth.users` esté vacío.** El helper de rol que se prueba es el auténtico de la migración. Un fallo con ON_ERROR_STOP cierra la conexión y revierte la transacción. La creación de la base desechable se hace fuera del script; eliminarla al terminar.

Se probaron 157 sentencias con PostgreSQL **17.5 WASM/PGlite** (rollback confirmó ausencia de tabla y esquema auth). También pasaron en PostgreSQL **16.15 nativo local**, relajando el guard de versión sólo en una copia temporal; la prueba entregada mantiene el requisito 17. Cobertura: auth vacío, claims/metadata no confiables, roles/confirmación/inactivo/correo cambiado, grants/RLS, altas/normalización/duplicados, validación completa, idempotencia/fingerprint/actor, CAS, dobles salidas/entradas, UTC ms, primera entrada `unknown`, revocación y fallo inducido de INSERT después de UPDATE con rollback conjunto. El motor 17 WASM es una comprobación de SQL, **no una prueba de Supabase administrado ni de concurrencia entre conexiones**; probar carreras reales antes de puesta en servicio.
