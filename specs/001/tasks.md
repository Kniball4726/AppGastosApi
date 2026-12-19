# Tareas 001 — API REST para gastos familiares

**Estado:** `spec.md` y `plan.md` aprobados; implementación API en curso. Pagos continúan bloqueados hasta validar Mercado Pago.

## Hecho en la etapa de esquemas

- [x] **T-01:** Diseñar e implementar `User`, `Expense`, `AuditLog`, `Household` y `RefreshSession` con pruebas.
- [x] **T-02:** Establecer modularidad, máximo de 300 líneas y actualización obligatoria de `MEMORY.md` en las reglas del proyecto.

## Aprobación

- [x] **T-03:** Revisar y aprobar `specs/001/spec.md`.
- [x] **T-04:** Revisar y aprobar `specs/001/plan.md` (access JWT 15 min, refresh JWT 7 días, edición pendiente con reset de aprobaciones).

## Implementación

- [ ] **T-05:** Validar endpoints/scopes de Mercado Pago y transferencias a CBU en documentación oficial/sandbox. Si no es compatible, pausar pagos y pedir decisión; no cambiar proveedor. *Pendiente; no se habilitan pagos.*
- [x] **T-06:** Agregar las dependencias aprobadas y validación de configuración de entorno sin mostrar secretos.
- [x] **T-07:** Crear `app.ts`, `server.ts`, conexión MongoDB con TLS, cierre ordenado y `GET /api/v1/health`.
- [x] **T-08:** Implementar middleware HTTP, CORS allowlist, Helmet, límites, validación, logger redactado, errores y presenters JSON.
- [x] **T-09:** Implementar registro/login/refresh/logout, refresh rotation, sesiones y autorización por hogar/rol.
- [x] **T-10:** Implementar hogares/invitaciones y administración de miembros con pruebas.
- [x] **T-11:** Implementar endpoints y servicios de gastos, aprobaciones, divisiones exactas y auditoría.
- [x] **T-12:** Integrar FCM con endpoints para registrar/eliminar dispositivos y pruebas de lógica mediante pruebas unitarias; entrega FCM real requiere credenciales.
- [ ] **T-13:** Implementar pagos Mercado Pago solo si T-05 confirma capacidad y el usuario aprueba el contrato de pagos.
- [ ] **T-14:** Ejecutar integración/arranque contra Mongo de prueba, pruebas de contrato completas y verificar el límite de 300 líneas. `npm test` y `npm run build` pasan; falta disponer de Mongo de prueba.
