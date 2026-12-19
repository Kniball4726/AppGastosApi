# Spec 001 — API REST para gastos familiares

- **ID:** `001`
- **Estado:** Aprobada; implementación en curso
- **Fecha:** 2026-12-19

## 1. Resumen y alcance

Construir un backend REST en TypeScript, Express y MongoDB para que un cliente independiente administre gastos compartidos de un hogar. El cliente no forma parte de esta etapa. La capa View del backend convertirá resultados de aplicación a respuestas JSON; Express no renderizará páginas HTML.

La aplicación seguirá MVC modular: modelos/repositorios, servicios de negocio, controladores, rutas y presenters JSON. Los esquemas `User`, `Expense`, `AuditLog`, `Household` y `RefreshSession` ya están aprobados e implementados.

## 2. Objetivos

- Crear y ejecutar un servidor Express con configuración segura y conexión MongoDB.
- Exponer endpoints REST para autenticación, hogares/invitaciones y gastos familiares.
- Proteger recursos por identidad, hogar y rol; registrar eventos de auditoría.
- Enviar avisos push mediante Firebase Cloud Messaging (FCM).
- Diseñar una integración de transferencias Mercado Pago en ARS, condicionada a validar soporte y permisos antes de mover dinero.

## 3. No objetivos

- Crear el cliente visual o páginas HTML en Express.
- Conversión entre ARS, USD y criptoactivos.
- Activar transferencias reales antes de confirmar por documentación y pruebas de sandbox que Mercado Pago soporta el flujo y la cuenta es elegible.
- Guardar CBU/CVU/alias o credenciales OAuth en texto claro.
- Cambiar de proveedor de pagos sin aprobación del usuario.

## 4. Requisitos funcionales

- **RF-01 — Registro:** el primer usuario que crea un hogar queda como administrador; se crea su usuario y hogar.
- **RF-02 — Invitaciones:** el administrador invita por correo SMTP; el token de invitación se almacena como hash, expira a las 24 horas y se acepta una sola vez. Un usuario pertenece a un único hogar.
- **RF-03 — Autenticación:** registro/inicio de sesión emiten JWT de acceso y refresh. El refresh es rotativo y revocable por dispositivo; solo se persiste su hash.
- **RF-04 — Autorización:** todo endpoint privado verifica identidad y pertenencia al hogar. El administrador gestiona miembros y todos los gastos; cada miembro consulta los gastos del hogar y administra los que creó, conforme a las reglas de la especificación.
- **RF-05 — Gastos:** crear/listar/consultar/editar/eliminar gastos; registrar pagador, importe, moneda, categoría, fecha, notas y participantes. Las consultas quedan limitadas al hogar autenticado. Una propuesta puede editarse mientras esté pendiente; cada edición reinicia las aceptaciones de los participantes.
- **RF-06 — Aprobación:** el creador selecciona los participantes. El total se divide entre pagador y seleccionados, igualitariamente por defecto y ajustable antes del envío; el pagador no se duplica si está seleccionado. Todos los seleccionados deben aceptar. Si alguien rechaza, la propuesta se cierra y cualquier corrección se registra como una nueva propuesta.
- **RF-07 — Dinero:** admitir inicialmente ARS, USD, BTC, ETH y USDT sin conversión; precisión: ARS/USD 2, BTC 8, ETH 18 y USDT 6 decimales. El remanente indivisible se asigna al pagador. Usar precisión exacta, nunca coma flotante binaria.
- **RF-08 — Auditoría:** registrar login/logout y creación, modificación, aceptación, rechazo y eliminación de gastos; no registrar contraseñas, JWT, tokens FCM/OAuth ni datos bancarios.
- **RF-09 — Notificaciones:** enviar push FCM a los participantes seleccionados al crear una propuesta pendiente y al cambiar su estado; tokens asociados al usuario/dispositivo.
- **RF-10 — Transferencias:** el objetivo es iniciar transferencias ARS por Mercado Pago desde la cuenta autorizada de cada usuario al pagador, con consentimiento explícito, idempotencia y estados trazables. Esta función no se habilita hasta pasar la validación técnica y de sandbox indicada en RF-11.
- **RF-11 — Gate de pagos:** antes de implementar o habilitar pagos reales, confirmar endpoints oficiales, soporte de transferencia a CBU, autorización OAuth por usuario, scopes, restricciones de cuenta, idempotencia, conciliación y manejo de errores. Si no está soportado, detenerse y pedir decisión; no sustituir proveedor ni simular éxito.

## 5. Requisitos no funcionales

- **RNF-01:** TypeScript estricto; cada módulo tendrá responsabilidad acotada y ningún archivo de código/pruebas superará 300 líneas físicas.
- **RNF-02:** HTTPS entre cliente y API en producción y TLS para MongoDB. El despliegue/configuración no permitirá desactivar verificación de certificados en producción.
- **RNF-03:** Configuración y secretos externos al código; validación en la frontera HTTP, errores homogéneos y sin filtrar detalles internos.
- **RNF-04:** Límites de cuerpo, CORS limitado a orígenes configurados, cabeceras seguras, rate-limit en rutas de autenticación y autorización por hogar.
- **RNF-05:** Contraseñas con hash resistente; secretos y tokens sensibles excluidos de logs y serialización de respuestas.
- **RNF-06:** Pruebas automatizadas unitarias, de integración y de contrato; pagos probados con sandbox/adaptadores, nunca con transferencias reales.

## 6. Criterios de aceptación

- [ ] `npm run build` compila y el servidor Express inicia solo con configuración válida.
- [ ] Una prueba de salud informa disponibilidad HTTP y del servicio requerido sin exponer secretos.
- [ ] Rutas de autenticación, hogar, invitaciones y gastos cumplen los contratos y permisos acordados.
- [ ] Ningún usuario puede acceder a recursos de otro hogar ni exceder su rol.
- [ ] Los refresh tokens revocados/expirados no permiten renovar sesión y sus secretos no se serializan ni registran.
- [ ] Gastos y divisiones conservan precisión exacta y transiciones de aceptación/rechazo válidas.
- [ ] Se escriben los eventos de auditoría previstos sin incluir secretos.
- [ ] Push y pagos tienen pruebas con adaptadores; pago real permanece deshabilitado hasta aprobar RF-11.
- [ ] `npm test` pasa y ningún archivo de código o prueba excede 300 líneas.

## 7. Decisiones para confirmar en el plan

- Respuesta JSON propuesta: `{ "data": ... }` para éxito y `{ "error": { "code": "...", "message": "..." } }` para error.
- Las expiraciones JWT acordadas son 15 minutos para access y 7 días para refresh, con rotación.
- Las URLs/orígenes del cliente se configuran mediante allowlist de entorno.
- Validar FCM, Mercado Pago y credenciales requeridas antes de activar esas integraciones.
