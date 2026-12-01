# Control de Material — proyecto para respaldo y entrega

> Para la rama `deploy/supabase`, sigue la [guía de operación actual](aplicacion/README_OPERACION.md#alojamiento-gratuito-con-supabase-y-render). Los pasos que siguen describen el respaldo original de MySQL y Manus.

Este paquete contiene el código fuente de la aplicación web de control de material quirúrgico, su esquema de base de datos, las pruebas y la documentación. Se preparó el 30 de noviembre de 2026, a partir de la versión `a2bca89b` del proyecto `dashboard_inventario`. No se modificó el funcionamiento de la aplicación alojada para producir este ZIP.

Puedes compartir este archivo con un desarrollador para revisión, mantenimiento o preparación de una instalación en otro entorno. El ZIP no es un instalador de Windows, un APK ni una aplicación que funcione al abrir un archivo HTML.

## Qué incluye

La carpeta `aplicacion/` contiene el frontend React, el servidor Express/tRPC, el control de accesos, la captura con lector y cámara, las etiquetas QR/Code 128, las dependencias declaradas en `package.json` y `pnpm-lock.yaml`, y las pruebas automatizadas. Incluye también `drizzle/schema.ts`, la migración SQL y su metadata, para crear una base nueva compatible.

`documentacion/GUIA_DASHBOARD_MATERIAL.md` explica la operación del dashboard. `catalogo/CATALOGO_REAL_EQUIPOS.csv` conserva los 39 equipos iniciales. El mismo catálogo está incorporado en `aplicacion/shared/catalog.ts`.

`alternativa_google_sheets/` incluye el script v7 y su guía como alternativa separada. No está conectado automáticamente al dashboard. No combines ambos como fuentes oficiales independientes sin una conciliación y una política de transición.

`MANIFIESTO_SHA256.txt` permite verificar la integridad de los archivos entregados. `documentacion/VERIFICACION_ENTREGA.md` registra la comprobación realizada al empaquetar.

## Qué no incluye

Por seguridad no se incluyen contraseñas, claves de API, cookies, archivos `.env` reales, el historial interno de Git, registros de diagnóstico, configuraciones privadas de Manus ni credenciales de despliegue. La plantilla `aplicacion/.env.example` contiene únicamente nombres de variables y campos vacíos.

No se incluyen `node_modules/` ni la compilación `dist/`: se generan al instalar dependencias y compilar. Tampoco se incluyen presentaciones anteriores o archivos Excel ajenos a esta aplicación.

**Este ZIP respalda el proyecto, no la base de datos en operación.** No contiene los movimientos reales, usuarios, destinos, técnicos ni las altas posteriores del catálogo guardadas en la base alojada. No se exportó ni se alteró esa base para esta entrega. Un respaldo de sus datos debe hacerse por separado, con acceso restringido; no conviene ponerlo en un paquete destinado a compartirse.

## Requisitos para otra instalación

La aplicación utiliza Node.js, pnpm, React/Vite, Express/tRPC y una base MySQL/TiDB. Para reproducir el entorno técnico, utiliza Node.js 22 y pnpm 10; los comandos originales están preparados para Linux o WSL. En Windows nativo, un desarrollador puede adaptar los scripts de variables de entorno.

**El inicio de sesión depende de Manus OAuth.** El receptor necesita un entorno con esa integración autorizada o debe adaptar la autenticación de su copia a un proveedor propio. Entregar el código no transfiere automáticamente permisos de Manus, el dominio publicado, la base alojada ni los servicios de la plataforma. No elimines la autorización del servidor para hacer que el dashboard parezca funcionar.

El backend de material permite inicialmente solo la identidad que coincida con `OWNER_OPEN_ID`. Cambiar el rol de una cuenta a `admin` no sustituye este requisito. Una instalación para varias personas requiere diseñar y validar sus permisos.

La cámara en otro dispositivo necesita HTTPS y permiso del navegador. La aplicación depende de conexión a internet y no incorpora registro sin conexión.

## Preparación de una copia — para el desarrollador

Dentro de `aplicacion/`, instala las dependencias:

```bash
pnpm install --frozen-lockfile
cp .env.example .env
```

Completa el `.env` de tu entorno con una conexión de base válida, un secreto nuevo y los datos autorizados de OAuth. No copies secretos de producción a un paquete compartido. Los servicios adicionales de la plantilla son opcionales si no se utilizan.

**Solo contra una base nueva y vacía**, aplica la migración incluida. Con Node.js 22, esta instrucción carga el `.env` para la herramienta:

```bash
node --env-file=.env node_modules/drizzle-kit/bin.cjs migrate
```

No ejecutes la instalación inicial contra la base alojada existente. La migración contiene `CREATE TABLE`; un historial de migraciones diferente puede causar conflictos. Para una base existente, primero realiza un respaldo privado y compara su esquema e historial de migraciones.

Después verifica y arranca tu entorno de desarrollo:

```bash
pnpm check
pnpm test
pnpm dev
```

La consola indica el puerto disponible, habitualmente 3000. Para el inicio de sesión real, configura el dominio, HTTPS y la URL de callback `/api/oauth/callback` según el proveedor autorizado. La ventana de login puede mostrarse sin una configuración completa, pero no podrá autenticar ni abrir el inventario privado correctamente.

Para compilar y arrancar el servidor de producción:

```bash
pnpm build
pnpm start
```

No se desplegó ni probó una instalación ajena a Manus durante este empaquetado. Los comandos orientan su preparación; la infraestructura y la autenticación externas deben validarse en el entorno receptor.

## Datos iniciales y alcance operativo

En una base nueva, el catálogo inicial se carga al abrir el control con la cuenta autorizada. Sus equipos comienzan **Por confirmar**, porque un catálogo no prueba la ubicación física. No se importan movimientos de Google Sheets ni de la base original al descomprimir este paquete.

La aplicación controla sets individuales, no cantidades, lotes ni consumo de implantes. El retorno registra ubicación/custodia y queda sujeto a revisión y liberación. Los colores por días fuera son alertas logísticas, no certificados de esterilidad.

## Forma recomendada de compartir

Comparte este ZIP con el desarrollador encargado de mantener el proyecto. Conserva otra copia privada de la base de datos y las credenciales en un medio seguro. Para que un operador use la aplicación, normalmente se comparte un enlace publicado con los permisos adecuados; enviar el ZIP no le concede acceso a los registros alojados.
