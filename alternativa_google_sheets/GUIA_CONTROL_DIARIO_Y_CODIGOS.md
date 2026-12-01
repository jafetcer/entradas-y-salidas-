# Control de material: registro diario y lectura de códigos

Esta versión usa Google Sheets como registro de entradas y salidas del almacén. Cada movimiento se guarda una sola vez en **HISTORIAL**. De ese historial se obtienen el **REGISTRO DIARIO** de la fecha consultada y el **PANEL DE CONTROL** del estado actual. El código identifica el equipo; no sustituye la confirmación de la entrega o recepción física.

## Qué se puede hacer con esta versión

La captura se realiza en una barra lateral de Google Sheets en el navegador de una computadora. Permite seleccionar un equipo en una lista o identificarlo mediante su código interno leído por un lector que funcione como teclado. El sistema registra la fecha y hora actuales, el movimiento, el destino, el técnico declarado y las observaciones.

Se mantienen los colores de seguimiento: azul para salidas de menos de 20 días, ámbar para 20 a 29 y rojo para 30 días o más. El verde significa únicamente **ubicación registrada en almacén**. No significa que el equipo esté completo, revisado, liberado o estéril. Los equipos sin movimientos aparecen diferenciados para no confundir ausencia de historial con una recepción confirmada.

La salida se bloquea cuando ya existe una salida activa. Después de registrar la entrada, puede registrarse una nueva salida, siempre sujeta al procedimiento de revisión y liberación que autorice la empresa. La primera entrada de un equipo sin historial está permitida; las entradas consecutivas del mismo equipo no lo están.

## Cómo trabajar durante el día

1. Abre la hoja en una computadora y usa el menú **CONTROL DE MATERIAL** para abrir la captura.
2. Elige **SALIDA** o **ENTRADA** antes de registrar.
3. Coloca el cursor en el campo de código y escanea la etiqueta, o selecciona el equipo de la lista. Comprueba el nombre que aparece.
4. Para una salida, selecciona hospital o destino. En ambos movimientos, selecciona el técnico y confirma la entrega o recepción física. Agrega observaciones si hay una incidencia o referencia documental.
5. Pulsa **Registrar**. Espera la confirmación antes de continuar con el siguiente equipo.

La lectura de un código por sí sola **no guarda movimientos**. Esto evita que una lectura de prueba, una etiqueta incorrecta o un escaneo repetido produzcan salidas involuntarias. Si el lector envía la tecla Enter al terminar, el formulario la utiliza para identificar el equipo, no para registrar una salida sin confirmación.

Si varios sets van al mismo destino con el mismo técnico, la captura conserva esos datos entre movimientos. Cada set mantiene una fila individual. No se pierde trazabilidad por agruparlos en una sola descripción.

Si el sistema avisa que el movimiento quedó registrado pero hubo un problema al actualizar las vistas, **no vuelvas a capturarlo**. Usa la opción de actualización del menú y revisa HISTORIAL. El reintento de una misma solicitud conserva su identificador para evitar duplicados; el bloqueo de salida/entrada también comprueba el estado guardado.

## Registro diario y equipos que siguen fuera

**REGISTRO DIARIO** muestra los movimientos de una fecha; no es una hoja de captura libre. La opción de ver el registro de hoy establece la fecha actual. Para consultar otro día, cambia la fecha en **B3** y ejecuta la opción de consultar la fecha elegida. Consultar un día anterior no cambia el estado actual de los equipos.

**PANEL DE CONTROL** muestra el último movimiento de cada equipo y los días transcurridos desde una salida que todavía no tiene retorno. El conteo usa días calendario en la zona horaria de la hoja, no periodos aproximados de 24 horas.

Las vistas se actualizan al abrir la hoja, registrar un movimiento o usar la actualización del menú. Esta entrega **no instala un programador para actualizar una hoja cerrada**. Si el archivo permanece abierto durante varios días sin movimientos, usa la actualización del menú antes de interpretar las alertas.

No escribas manualmente movimientos en REGISTRO DIARIO ni cambies los estados del panel: son vistas regenerables. No borres registros de HISTORIAL. Para un error de captura, identifica la fila y concilia la corrección con el responsable del control; no registres una devolución ficticia para ocultar una salida incorrecta.

## Uso de código de barras o QR

La opción recomendada para iniciar es un lector USB configurado como **HID/teclado**. En ese modo, la lectura se introduce como texto en el campo que tenga el cursor; la documentación de Zebra describe ese funcionamiento.[1] No necesitas una integración de software específica del lector si transmite correctamente el código como teclado.

Un lector Bluetooth también puede servir **si trabaja en modo teclado y es compatible con la computadora**. Antes de comprar, confirma ese modo y que pueda leer el tipo de etiqueta elegido. Prueba primero en un editor de texto: el valor leído debe coincidir exactamente con el código de CATÁLOGO, columna D, sin prefijos ni caracteres extra.

Para etiquetas lineales puede usarse Code 128 con el código interno; para QR debe codificarse ese mismo texto. Ejemplo: el set **LCP 3.5 #1** tiene en el catálogo inicial el código **LCP35-001**. La etiqueta debe contener `LCP35-001`, no el nombre completo del equipo ni una dirección web.

Esta entrega asigna o conserva los **valores de los códigos**, pero **no imprime ni genera las imágenes de las etiquetas**. Para imprimirlas, exporta los valores de la columna D a la herramienta de etiquetas que use el almacén. Confirma siempre el código del archivo real antes de imprimir; tus códigos actuales pueden ser distintos de los del catálogo inicial.

Un código de producto del fabricante no necesariamente identifica una caja física única. Cada set que deba salir y retornar de manera independiente necesita su propio código, incluso si dos sets contienen el mismo tipo de instrumental. No reutilices un código de un equipo retirado para otro equipo. Esta versión controla equipos/sets individuales: **no descuenta cantidades, lotes o consumos de implantes y biomateriales**. CHIP y MATRIZ, por ejemplo, requieren un control adicional si se administran como consumibles y no como unidades físicas retornables.

Coloca la etiqueta en el contenedor o punto de identificación autorizado por la empresa. No adhieras material de etiquetado a instrumental ni supongas que una etiqueta común puede pasar por un ciclo de reprocesamiento; valida el soporte con el procedimiento aplicable.

## Qué ocurre con el celular

La barra lateral está diseñada para Google Sheets en navegador de escritorio mediante HTML Service y Apps Script.[2] **No incluye lectura con la cámara del celular ni una aplicación móvil.** Escanear un QR con la cámara habitual puede mostrar el texto, pero no registra automáticamente una entrada o salida en esta hoja.

Si quieres operar exclusivamente con celulares, conviene una segunda modalidad: una interfaz móvil con cámara y formulario, o una aplicación como AppSheet cuya compatibilidad, licencia y permisos se validen antes de implementarla. En cualquier caso, el escaneo debe ir acompañado de un movimiento, un responsable y una confirmación; el QR por sí mismo no determina si el material entra o sale.

## Instalar sin borrar lo que ya tienes

1. En tu archivo actual, usa **Archivo → Hacer una copia**. Realiza primero la instalación y las pruebas en esa copia.
2. En la copia, abre **Extensiones → Apps Script**. Conserva aparte el código anterior y reemplázalo por **CONTROL_MATERIAL_REGISTRO_DIARIO_v7.gs** completo. No dejes versiones antiguas con las mismas funciones en otros archivos `.gs` del mismo proyecto.
3. Guarda. Ejecuta **instalarControlDiario** una vez y autoriza la ejecución con tu cuenta de Google si se solicita.
4. Regresa a la hoja y recárgala. Aparecerá el menú **CONTROL DE MATERIAL**.
5. Revisa **CATÁLOGO** y **CONFIGURACIÓN** antes de capturar. En CONFIGURACIÓN, los hospitales/destinos van en B desde la fila 5 y los técnicos en D desde la fila 5. La fila 4 es encabezado. Completa los datos reales si esas listas están vacías.

El instalador no reinicia las hojas. Conserva CATÁLOGO, CONFIGURACIÓN y las ocho columnas anteriores de HISTORIAL. Añade a HISTORIAL las columnas técnicas J, K y L para código de equipo, identificador de movimiento y canal de captura. Si detecta otros datos en esa zona o una estructura incompatible, se detiene para no sobrescribirla.

Las primeras seis columnas operativas del panel se conservan en la misma posición. Su contenido se vuelve a calcular desde el historial; no se preservan cambios manuales hechos en las celdas de estado. Los equipos retirados del catálogo que aún tienen historial no se ocultan: se muestran como casos por revisar.

La secuencia operativa se basa en el número de movimiento de HISTORIAL, columna B; no en la posición visual de la fila. Ordenar la hoja no modifica esa secuencia. No renumeres registros antiguos. Números ausentes o repetidos para un mismo equipo, fechas inválidas o movimientos desconocidos se señalan como casos de conciliación y pueden bloquear nuevas capturas de ese equipo.

### Agregar un equipo

En CATÁLOGO, agrega una fila con el nombre en B, el tipo en C y un código único en D. Puedes dejar D vacía y ejecutar la sincronización para que el sistema complete un código interno sin cambiar los existentes. El nuevo equipo se obtiene al volver a abrir o recargar la captura.

**No cambies códigos ya utilizados.** Las filas nuevas usan el código como identidad estable. Los registros antiguos que aún no tienen código se concilian por nombre, por lo que no debes renombrar esos equipos sin revisar la correspondencia histórica. Si detectas un nombre duplicado o un código repetido, corrige el catálogo antes de registrar; el sistema no fusiona silenciosamente equipos diferentes.

## Prueba antes de pasar al archivo de operación

En la copia de prueba, usa un set sin historial para registrar una entrada inicial. Registra una salida y verifica la fila en HISTORIAL, su aparición en REGISTRO DIARIO y el estado externo del panel. Intenta una segunda salida: debe bloquearse. Registra el retorno y comprueba la ubicación en almacén; una segunda entrada debe bloquearse.

Prueba también el código escrito manualmente en el campo del lector y luego el mismo código con el lector real. Confirma que ambos muestran el mismo set. Agrega un equipo a CATÁLOGO, sincroniza y vuelve a abrir la captura para verificar que aparece.

No están validadas todavía la ejecución en tu Google Sheet real ni la lectura con tu dispositivo físico. Las pruebas locales del código se informan por separado y no sustituyen esa verificación operativa.

## Alcance médico y documental

Los umbrales de 20 y 30 días son criterios de seguimiento logístico tomados de la propuesta anterior. **No establecen una vigencia clínica de esterilidad.** La esterilidad y la liberación para uso dependen del procedimiento autorizado, el empaque, los registros de procesamiento y las instrucciones aplicables.

No captures datos de pacientes en observaciones. El nombre de técnico seleccionado es un dato declarado por quien registra; esta versión no implementa firma electrónica ni una validación independiente de identidad. Restringe la edición del archivo a las personas autorizadas y asigna la conciliación del historial a un responsable.

## Referencias

[1]: https://docs.zebra.com/us/en/scanners/general/sm72-ig/c-sm72-getting-started/c-sp72-host-interfaces.html "Zebra: interfaces de conexión de lectores"
[2]: https://developers.google.com/apps-script/guides/dialogs "Google Apps Script: cuadros de diálogo y barras laterales"
