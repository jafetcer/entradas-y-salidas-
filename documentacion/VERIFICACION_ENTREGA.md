# Verificación de la entrega

Paquete preparado el 30 de noviembre de 2026 para respaldo del código y entrega a un desarrollador. La aplicación corresponde al checkpoint `a2bca89b`; el código copiado se conserva sin modificaciones funcionales.

Se ejecutó `pnpm check` sobre el código original que se copió al paquete y no se detectaron errores TypeScript. Se ejecutó además `env -u DATABASE_URL pnpm test`: pasaron 40 pruebas y se omitió automáticamente la prueba de integración con base de datos. Esta ejecución evitó conectarse a la base en operación. La prueba de integración permanece incluida para su ejecución en un entorno autorizado.

Antes de comprimir, se comprueba que los archivos copiados coincidan con los originales, que los componentes y configuraciones principales estén presentes, que no haya enlaces simbólicos ni archivos privados excluidos y que no aparezcan en el paquete los valores disponibles de las credenciales del entorno. Se genera un manifiesto SHA-256 de los archivos y se verifica el ZIP completo contra ese manifiesto y su comprobación CRC.

No se ejecutó una migración ni se exportaron movimientos, cuentas, destinos o técnicos de la base alojada. No se probó ni se desplegó una instalación en infraestructura externa. El ZIP permite conservar y revisar el proyecto, pero su ejecución completa requiere configurar una base y la autenticación.

Las dependencias, el frontend, el servidor, las pruebas, el esquema SQL, el catálogo inicial y las guías están incluidos. Las bibliotecas instaladas, compilaciones, archivos `.env` reales, claves, cookies y registros de diagnóstico quedan fuera de la entrega.
