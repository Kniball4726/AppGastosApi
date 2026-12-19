# MEMORY.md — AppGastos

Registro persistente de decisiones arquitectónicas, contexto del dominio y aprendizajes del proyecto.

## Contexto inicial

- **Proyecto:** AppGastos
- **Perfil:** `node`
- **Fecha de creación:** 2026-12-19
- **Estado actual:** Esquemas y spec/plan aprobados; API MVC implementada en gran parte. Integración de pagos e integración real con Mongo pendientes.

## Decisiones clave (ADR resumido)

| Fecha | Decisión | Motivo | Impacto |
| --- | --- | --- | --- |
| 2026-12-19 | Adopción de estructura SDD | Mantener especificaciones, planes y tareas trazables antes de codificar | Flujo guiado por `specs/` |
| 2026-12-19 | API de gastos familiares definida por etapas | TypeScript, Express, MongoDB, MVC, JWT de acceso + refresh revocable, hogar compartido y auditoría sin secretos | Esquemas aprobados; alcance de endpoints e integraciones sigue pendiente |
| 2026-12-19 | Gastos con aceptación y pago dividido | Aprobación del otro miembro, división 50/50 ajustable antes de enviar, push y objetivo de transferencia real mediante Mercado Pago | No implementar pagos/push hasta resolver decisiones bloqueantes y validar integraciones |
| 2026-12-19 | Modularidad y límite de tamaño | Evitar código monolítico y mantener archivos de código fuente/pruebas en 300 líneas físicas o menos | Regla obligatoria en `docs/constitution.md`, `AGENTS.md`, `GEMINI.md` y skill SDD |
| 2026-12-19 | Actualización obligatoria de memoria | `MEMORY.md` debe actualizarse al finalizar cada iteración, incluso si no hay nuevas decisiones | Regla explícita en `AGENTS.md`; también reflejada en `GEMINI.md` y skill SDD |
| 2026-12-19 | Cliente desacoplado de la API | El cliente visual será independiente; Express solo presentará JSON (sin HTML renderizado) | `specs/001/plan.md`; el plan de implementación espera aprobación |
| 2026-12-19 | Plan de servidor Express aprobado | API MVC con presenters JSON, JWT access 15 min/refresh 7 días y edición de propuestas pendientes con reinicio de aprobaciones | Implementación autorizada; transferencias Mercado Pago siguen tras gate técnico |

## Aprendizajes y notas operativas

- _Agrega aquí restricciones descubiertas, comandos frecuentes o convenciones del entorno._
- Monedas acordadas para el alcance inicial: ARS, USD, BTC, ETH y USDT; sin conversión.
- Detalle acordado: precisión ARS/USD 2, BTC 8, ETH 18 y USDT 6; solo pagos reales ARS; hogares multiusuario (cada usuario en uno); varios refresh sessions por usuario; push por FCM.
- En hogares con varios miembros, el creador elige participantes y todos deben aceptar; creador del hogar es admin e invita por correo con invitaciones que expiran y se usan una sola vez. El importe se reparte entre pagador y seleccionados, con remanente para el pagador; un rechazo cierra la propuesta y puede reenviarse como una nueva. Transferencias por usuario con OAuth son objetivo, pero requieren validar soporte de Mercado Pago y almacenamiento seguro.
- El usuario aprobó e implementó los esquemas `User`, `Expense`, `AuditLog`, `Household` y `RefreshSession`; los tokens FCM se asocian al usuario y las sesiones refresh se guardan por separado.
- `npm test` (incluye build) pasa con 10 pruebas. Los archivos de código y pruebas revisados quedan por debajo de 300 líneas.
- Mercado Pago y las transferencias reales quedan pendientes de validar; no se almacenan CBU ni credenciales OAuth.
- El plan contempla servidor Express, controladores MVC y presenters JSON; la implementación ya está autorizada por el usuario. No leer ni mostrar el contenido de `.env`.
- API implementada hasta gastos/aprobaciones: Express, Mongo, auth JWT, hogares/invitaciones, auditoría y FCM, con presenters JSON; pagos Mercado Pago aún sin implementar a la espera del gate T-05.
- Los endpoints de gastos usan reparto exacto con Decimal128/BigInt, reset de aprobaciones al editar una propuesta pendiente y aceptación por todos los participantes. Si el pagador aparece también en la selección, cuenta una sola vez; la parte indivisible queda para el pagador.
- Dispositivos FCM se pueden registrar/eliminar por usuario autenticado (`/users/me/devices`). La respuesta HTTP informa el resultado de entrega push; credenciales FCM reales no se han probado.
- Validación más reciente: `npm test` compila y pasa 17 pruebas. Falta ejecutar arranque e integración contra una instancia MongoDB de prueba; no se leyó `.env`.
