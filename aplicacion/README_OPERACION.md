# Dashboard operativo de control de material

La nueva sección operativa del proyecto tiene dos acciones principales: **Dar salida** y **Registrar retorno**. Los movimientos se guardan en una base de datos de la aplicación; no son una simulación visual. El dashboard anterior se conserva en `/demostracion`, identificado expresamente como demostración con datos ficticios.

## Abrir y preparar el control

Abre la aplicación e inicia sesión con tu clave personal. Los permisos del perfil se verifican en el servidor.

En **Configuración**, agrega los hospitales/destinos y los nombres reales de los técnicos. No se precargaron nombres ficticios. El técnico seleccionado es un responsable declarado; la aplicación también registra la cuenta que efectivamente guardó el movimiento.

El catálogo inicial contiene los 39 equipos y sus códigos internos. Aparecen **Por confirmar**, no automáticamente en almacén: cargar un catálogo no prueba la ubicación física. Antes de adoptar la aplicación como control oficial, concilia el inventario y las salidas activas de tu archivo actual.

**Tu Google Sheet no se modificó. Su historial no está importado ni sincronizado.** No uses simultáneamente ambos sistemas como registros oficiales independientes: define la fuente de control durante la transición y valida una importación antes de abandonar la hoja anterior.

La versión nueva está disponible en la vista previa del proyecto. Para actualizar el dominio permanente anterior con esta versión, usa **Publicar** en el panel del proyecto después de revisarla. No supongas que el sitio publicado anterior ya tiene estos cambios.

## Registrar una salida en pocos pasos

1. Pulsa **Dar salida**.
2. Identifica el equipo con la pistola, cámara, foto de etiqueta o lista manual.
3. Revisa nombre, destino y técnico. Pulsa **Confirmar salida** cuando se efectúe la entrega física.

Después de elegir destino y técnico por primera vez, esos valores se recuerdan en ese dispositivo. Para varios sets con los mismos datos, puedes identificar cada uno y confirmar. Cada equipo conserva su movimiento individual.

El lector debe trabajar como teclado y enviar Enter al finalizar. Mantén el cursor en **Código del equipo**. El lector identifica el set: **Enter no guarda automáticamente la salida**. La salida se bloquea si el equipo ya tiene una salida activa.

## Cámara o fotografía del QR

En el celular, abre el enlace directamente en un navegador actualizado y pulsa **Escanear QR**. Autoriza la cámara y enfoca la etiqueta. No es necesario tomar una foto si la cámara logra leerla en vivo.

También puedes usar **Foto del QR** para tomar o seleccionar una fotografía de la etiqueta. La imagen se procesa en el dispositivo para leer su código; no se sube ni se guarda como evidencia. Una foto del instrumental sin un código legible no identifica el set con seguridad.

La captura por navegador depende del teléfono y de los permisos. La cámara requiere HTTPS y autorización; una vista incrustada puede bloquearla, por lo que conviene abrir la aplicación en una pestaña independiente.[1] Se utiliza una biblioteca que permite leer códigos en cámara y en imágenes.[2]

Esta entrega es una **aplicación web adaptable al celular**, no un archivo APK ni una aplicación publicada en App Store. En iPhone puedes usar **Compartir → Añadir a pantalla de inicio** como acceso directo. Requiere conexión a internet: no se implementó una cola de captura sin conexión.

## Preparar las etiquetas

Ve a **Equipos y etiquetas**, busca el set y pulsa **Ver etiqueta**. Cada etiqueta incluye un QR y un código de barras Code 128 con el mismo código interno. Usa **Abrir etiqueta para imprimir** y luego la opción de impresión del navegador. Permite la ventana emergente si el navegador la bloquea.

Los códigos contienen el identificador del set, por ejemplo `LCP35-001`; no son un enlace que registra una salida por sí mismo. El QR debe leerse dentro de la captura de la aplicación. La cámara habitual del teléfono puede mostrar el texto del código sin abrir ni registrar un movimiento.

Antes de pegar la etiqueta, comprueba que el nombre, el código y el equipo físico coincidan. Dos cajas independientes necesitan dos códigos distintos, aunque contengan el mismo instrumental. No reutilices códigos de equipos retirados.

La etiqueta generada es una propuesta de identificación logística. Usa el contenedor o soporte autorizado por tu empresa. No está validada para adherirse al instrumental ni para sobrevivir a esterilización. La compatibilidad del lector con QR o Code 128 depende del dispositivo.

## Retorno, consultas y controles

**Registrar retorno** guarda la recepción física en almacén. También puedes hacerlo desde **Equipos fuera**, seleccionando el equipo. Un segundo retorno consecutivo se bloquea. La ubicación vuelve a almacén y los datos de la salida activa se limpian del estado actual, pero sus movimientos permanecen en el historial.

En **Registro diario**, elige una fecha para consultar sus movimientos. Puedes exportar ese día o todo el historial a CSV. El archivo no está vinculado automáticamente con Excel; es una exportación para consulta y conciliación.

**Equipos fuera** muestra destinos, responsables y días calendario de una salida activa. Los días se calculan con zona horaria de Ciudad de México. El seguimiento es azul para menos de 20 días, ámbar para 20–29 y rojo para 30 o más. Los contadores se actualizan al consultar datos; no se crearon notificaciones automáticas externas.

Los movimientos y el estado se guardan en una misma transacción. Cada intento tiene un identificador para recuperar respuestas perdidas sin duplicarlo. Si un mensaje indica que no se pudo confirmar el guardado, usa **Verificar registro** en el mismo intento; no generes otra salida. Una versión de estado evita que dos dispositivos sobrescriban cambios concurrentes del mismo equipo.

## Alcance y validación

El control cubre sets físicos individuales, no cantidades, lotes ni consumos de implantes y biomateriales. La ubicación **En almacén** no acredita que el material esté completo, estéril o liberado para cirugía. Los umbrales de días son alertas logísticas, no una vigencia clínica de esterilidad. Aplica el procedimiento autorizado de revisión y liberación.

Pasaron **41 pruebas automatizadas**, incluida una prueba de transacción y rollback en la base real. Los datos de esa prueba se revirtieron y no se conservaron movimientos ficticios. Se comprobó además la interfaz con lector simulado, lectura de QR desde una imagen, generación de etiquetas y ausencia de desbordamiento horizontal en pantalla móvil.

Quedan pendientes la prueba de tu pistola real, la lectura en vivo con tu celular, la impresión y pegado de etiquetas y la conciliación del historial anterior. No captures datos de pacientes en las observaciones.

## Referencias

[1]: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia "MDN: permisos y seguridad del acceso a cámara"
[2]: https://github.com/zxing-js/browser "ZXing Browser: lectura de códigos desde cámara e imágenes"

## Cuentas del equipo e instalación en celulares

Aplica las migraciones en la base de la instalación antes de arrancar el servidor.
Crea la primera cuenta administradora desde el servidor:

```bash
pnpm access:admin "Nombre de la persona administradora"
```

Comparte esa clave en privado. Una vez dentro, abre **Configuración → Accesos del equipo**
para generar una clave individual por persona y asignarle un perfil:

- **Administrador** gestiona cuentas, destinos, técnicos y equipos. También registra movimientos.
- **Operador** consulta el inventario y registra salidas y retornos.
- **Consulta** puede ver el inventario y el historial.

La clave se muestra al generarla. Si se pierde, revoca ese acceso y genera otro.
Al revocar una clave, también se invalidan sus sesiones activas. El historial conserva
el nombre con el que se registró cada movimiento. La cuenta titular de Manus OAuth
sigue disponible cuando la integración está configurada.

Los celulares deben abrir la misma URL HTTPS. Usa **Instalar en el celular** desde
Chrome en Android o **Compartir → Añadir a pantalla de inicio** desde Safari en iPhone.
La aplicación instalada usa la misma base de datos que el navegador y requiere conexión.

### Alojamiento en internet

El despliegue con Docker Compose incluye la aplicación, PostgreSQL con almacenamiento
persistente y Caddy para HTTPS. Necesita un servidor Linux con Docker Compose,
los puertos TCP 80 y 443 disponibles y un nombre DNS apuntado al servidor.

En `aplicacion/`, guarda en un archivo privado `.env.deploy` el dominio en
`MATERIAL_DOMAIN` (sin `https://`) y dos valores hexadecimales aleatorios
distintos en `POSTGRES_PASSWORD` y `JWT_SECRET`.
Puedes generar cada valor con `openssl rand -hex 32`.

```bash
docker compose --env-file .env.deploy up -d --build
docker compose --env-file .env.deploy exec app ./node_modules/.bin/tsx scripts/create-admin.ts "Nombre de la persona administradora"
```

Cuando el dominio responda por HTTPS, entra con esa clave y crea las cuentas del
equipo desde Configuración. Conserva respaldos de PostgreSQL y del archivo privado de
configuración. El primer arranque crea una base nueva y carga el catálogo inicial
al consultar el inventario por primera vez.

### Alojamiento gratuito con Supabase y Render

1. Crea un proyecto **Free** en Supabase. En **Connect**, selecciona **Session
   pooler** (puerto 5432) y copia la cadena PostgreSQL. Sustituye el marcador de
   contraseña y codifica caracteres reservados de la contraseña en la URL.
2. Descarga el certificado CA desde la configuración SSL de la base en Supabase.
3. Crea un **Blueprint** de Render con este repositorio y selecciona la rama
   `deploy/supabase`. El archivo `render.yaml` configura el servicio gratuito.
   Guarda la cadena como `DATABASE_URL` y el contenido del certificado PEM como
   `DATABASE_CA_CERT` en las variables de Render. Render genera `JWT_SECRET` y
   aplica las migraciones antes de iniciar la aplicación.
4. Para crear la primera clave de administrador, configura las mismas variables
   en el archivo `.env` privado de una copia de `aplicacion/` y ejecuta
   `pnpm access:admin "Tu nombre"` después del primer despliegue. Entrega las claves
   individuales desde **Configuración → Accesos del equipo**.
5. Abre el enlace HTTPS de Render desde dos celulares con cuentas distintas.
   Verifica el inventario compartido y usa **Instalar en el celular**.

Las tablas operativas viven en el esquema privado `control_material`. El
navegador usa la API de la aplicación y el servidor se conecta a PostgreSQL.
La instalación inicial crea la estructura y carga el catálogo del repositorio.
Para conservar datos de una instalación anterior de MySQL se requiere una
exportación e importación aparte.

Render Free puede tardar en responder tras un periodo de inactividad. Supabase
Free puede pausar el proyecto tras una semana de poca actividad.

### Publicación en Vercel con Supabase

Importa el repositorio en Vercel y configura **Root Directory** como `aplicacion`.
En la configuración de Git, elige `deploy/supabase` como rama de producción.
El archivo `vercel.json` configura la compilación y sirve la web junto a su API.
El primer despliegue de producción aplica las migraciones de PostgreSQL.

En **Settings → Environment Variables**, guarda `DATABASE_URL` del **Session
pooler** de Supabase, `DATABASE_CA_CERT` y un `JWT_SECRET` aleatorio. Aplica
los tres valores al entorno **Production**. Usa una base independiente si necesitas
probar el inventario en despliegues Preview. Crea la primera clave de administrador
siguiendo la sección de cuentas del equipo.

El plan Hobby de Vercel está destinado a uso personal no comercial.
