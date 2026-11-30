# Mesa Cero — integración y pruebas de entrega

Los cambios de este repositorio se realizan en `integracion-render`. No se modificó `main`, el backend ni la configuración de la base de datos. El diseño y los recursos visuales existentes se mantienen.

## Flujos conectados
- Catálogo y mesas mediante GET público, con estado de carga/error y sin datos inventados.
- Registro con formato de teléfono mexicano (10 dígitos, +52 opcional), correo, nombre, contraseña y confirmación; RSA-OAEP SHA-256 obligatorio, clave pública renovada en cada autenticación. El backend almacena hash PBKDF2.
- Login del cliente y personal, sesión comprobada con `/auth/me`, guard de rutas diferenciado para administrador, mesero y cajero, cierre de sesión.
- Reservas públicas: contacto, fecha/hora futura de Oaxaca, capacidad y zona; 2 horas de duración y folio del servidor únicamente al recibir éxito. La respuesta de la API es pendiente, no confirmada. La disponibilidad futura definitiva se determina al insertar; el estado inicial de mesas representa el momento actual. El historial de solicitudes mostradas solo corresponde a esta sesión.
- Personal: creación atómica de comandas, listado y detalle, cambio de estado, caja y cobros registrados (no procesamiento bancario), apertura y cierre de turno propio.
- Administración: vistas SQL reales, catálogo (precio/disponibilidad), estado manual de mesa activa/fuera de servicio (ocupación calculada), agenda y estado de reservas, ventas por fecha/hora.
- Mensajes de error y bloqueo durante operaciones asíncronas. Un error de red después de un POST no garantiza que no haya sido registrado: consultar antes de repetir.

## Dependencias imprescindibles del backend (entregar al compañero)
1. **Autorización real por endpoint y método:** AdminFilter permite actualmente los tres roles de personal a todos los recursos /admin/*. Los guards de Angular no sustituyen la seguridad del servidor. Administrador: CRUD y reportes completos; mesero: lectura de mesas/catálogo, comandas y transición operativa; cajero: lectura de cuentas, cobros y sus propios turnos. Validar dueño del turno y actor del pedido desde el token, no confiar en IDs del usuario. Retornar 403 cuando el rol no puede realizar una acción y 401 si no hay sesión. CORS no es autorización.
2. **Validación de registro en servidor:** replicar formato nacional de teléfono, normalización, correo y fuerza/longitud de contraseña; índice único sobre teléfono normalizado (revisar duplicados antes de migrar) y correo; el cliente puede evitar la validación de Angular. Eliminar respaldo de contraseña sin RSA si el requisito académico exige el cifrado de aplicación. Mantener HTTPS.
3. **Verificación real por SMS y correo:** integrar proveedor de OTP SMS, códigos de uso único/expiración, intentos limitados, comprobación previa al alta y registro de teléfono verificado. Recuperación: endpoints solicitud/verificación/cambio con token de un solo uso, no exponer existencia de cuentas. Actualmente no hay endpoints ni proveedor, por tanto no se ofrece recuperación ficticia.
4. **Pedidos y reservas del cliente:** endpoints autenticados de creación y consulta propios, por ejemplo POST /api/mis-pedidos y GET /api/mis-pedidos, GET /api/mis-reservas; enlazar usuario_id mediante claims del token, no parámetros confiados del navegador. POST /api/reservas actual no vincula usuario_id; mantiene un comprobante local durante la sesión. No se usa /admin/comandas para un cliente ni se incrusta X-Admin-Key en Angular.
5. **Disponibilidad por fecha:** GET /api/disponibilidad?inicio=...&fin=...&personas=... con zona opcional y exclusión de reservas superpuestas. La restricción de PostgreSQL ya bloquea cruces; la interfaz indica que el estado mostrado es actual.
6. **Consistencia:** transiciones autorizadas en servidor, no cerrar pedido con saldo; pagos idempotentes, auditoría con actor desde token, paginación/filtro de vistas (reportes limitados a 200 filas). Registrar pagos solo si realmente recibidos, sin usar tarjeta real. Revocación de token por baja/cambio de rol; /auth/me actual solo verifica firma y claims. Configurar API_TOKEN_SECRET seguro y estable en Render.
7. **Pruebas de seguridad**: verificar que un cliente no obtenga /api/admin/*, mesero no pueda alterar catálogo ni cobrar, cajero no pueda editar productos o pedidos, ni acceder al turno ajeno.

## Cuentas de prueba reales
El SQL inicial 04_datos_demo.sql contiene roles, pero no usuarios ni contraseñas. No hay credenciales predeterminadas disponibles. Registrar cuatro usuarios de prueba con correos distintos y contraseñas privadas distintas (letras y números, mínimo 8), usando números de prueba autorizados por el equipo. Nunca guardar claves en el frontend ni hacer públicos los permisos de administración.

Después de registrarlos, el compañero con acceso autorizado a PostgreSQL debe ejecutar una actualización cuidadosamente limitada a los correos de las cuentas creadas para la demostración:

```sql
BEGIN;
UPDATE mesacero.usuarios u
SET rol_id = r.id
FROM mesacero.roles r
WHERE (u.correo,r.nombre) IN (
 ('admin@mesacero.test','administrador'),
 ('mesero@mesacero.test','mesero'),
 ('cajero@mesacero.test','cajero')
)
RETURNING u.id,u.correo,r.nombre;
-- Comprobar que exactamente las tres cuentas de prueba previstas fueron afectadas.
-- Si no coinciden, ROLLBACK; si coinciden, COMMIT.
```

La cuenta cliente conserva el rol cliente. Cerrar e iniciar sesión nuevamente tras asignar los roles, para emitir un token actualizado. Eliminar o desactivar cuentas de demostración al finalizar.

## Ejecución
```sh
git switch integracion-render
git pull --ff-only
npm ci
npm run build
node --test tests/validation.test.mjs
npm start
```
Para pruebas de navegador con API interceptada: instalar Python Playwright y cryptography, ejecutar `python -m playwright install chromium`, y `python tests/smoke.py` (definir CHROMIUM si se usa una instalación propia). No se modifica el backend público. La compilación de producción se sirve desde dist/mesa-cero-frontend/browser.
Render debe desplegar la rama integracion-render; revisar el estado de compilación y probar desde https://mesa-cero-web.onrender.com. Mantener Rewrite /* a /index.html y CORS_ORIGINS con ese dominio.

## Evidencia de esta revisión
- Compilación de producción Angular: exitosa.
- Pruebas unitarias de validación (4): aprobadas.
- Prueba en Chromium con API interceptada: visitante/cliente sin acceso a administración, login fallido, registro y cifrado RSA real descifrado por la clave privada de prueba, rechazo de reserva, recepción del folio, permisos de mesero/cajero/administrador, alta y avance de comanda, apertura/cobro/cierre de caja, actualización de producto; sin excepciones de navegador.
- API pública real (consulta no destructiva): health, catálogo (7 productos), mesas (6 registros), public-key HTTP 200; preflight CORS desde dominio web HTTP 204; reporte administrativo sin token HTTP 401.
- Las operaciones autenticadas contra PostgreSQL real se deben probar con las cuentas de cada rol, después de coordinar los permisos del backend. El navegador de pruebas usó datos aislados para no alterar pedidos, reservas ni cobros del equipo.
