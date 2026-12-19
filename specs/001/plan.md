# Plan Técnico 001 — API REST para gastos familiares

- **Estado:** Aprobado por el usuario; implementación autorizada. Pagos siguen bloqueados hasta completar su gate técnico.
- **Alcance:** servidor Express y API JSON; el cliente visual se desarrolla por separado.

## 1. Arquitectura MVC

- **Model:** esquemas Mongoose ya creados (`User`, `Household`, `Expense`, `AuditLog`, `RefreshSession`); repositorios encapsularán acceso MongoDB.
- **View:** presenters/serializers JSON que exponen DTOs y excluyen hashes, tokens, credenciales y metadatos internos. No habrá templates ni HTML en Express.
- **Controller:** controladores Express traducen HTTP a casos de uso y respuestas; no contienen reglas de negocio ni consultas Mongo directas.
- **Service:** casos de uso para autenticación, hogares/invitaciones, gastos/aprobaciones, auditoría y notificaciones.
- **Infrastructure:** configuración, conexión MongoDB, logging e integraciones FCM/Mercado Pago.

## 2. Módulos previstos

```text
src/
  app.ts
  server.ts
  config/
  routes/
  controllers/
  views/
  services/
  repositories/
  models/
  middleware/
  integrations/
```

`app.ts` compondrá middleware y rutas sin abrir puertos. `server.ts` validará configuración, conectará MongoDB, iniciará el servidor y manejará apagado ordenado. Cada archivo tendrá una responsabilidad y menos de 300 líneas físicas.

## 3. Contratos REST propuestos

Prefijo común: `/api/v1`. Respuestas exitosas: `{ "data": ... }`; errores: `{ "error": { "code": "...", "message": "..." } }`, sin stack traces.

| Grupo | Endpoints propuestos | Responsabilidad |
| --- | --- | --- |
| Salud | `GET /health` | Estado HTTP y de MongoDB sin divulgar configuración |
| Auth | `POST /auth/register`, `/login`, `/refresh`, `/logout` | Registro de hogar/admin, login y ciclo de sesión |
| Sesión/usuario | `GET /users/me`, `GET /sessions`, `DELETE /sessions/:id`, `POST /auth/invitations/accept` | Perfil propio, revocación por dispositivo y aceptación de invitación |
| Hogar | `GET /households/me`, `POST /households/me/invitations`, `DELETE /households/me/members/:userId` | Consultar hogar, invitar y administrar miembros |
| Gastos | `POST /expenses`, `GET /expenses`, `GET /expenses/:id`, `PATCH /expenses/:id`, `DELETE /expenses/:id` | Crear/listar/consultar y administrar gastos autorizados; PATCH solo mientras esté pendiente y reinicia todas las aprobaciones |
| Aprobación | `POST /expenses/:id/accept`, `POST /expenses/:id/reject` | Registrar respuesta individual y actualizar estado agregado |
| Dispositivos | `PUT /users/me/devices`, `DELETE /users/me/devices/:deviceId` | Registrar o quitar token FCM del usuario autenticado |

Las rutas de pagos se definen solo después de comprobar el flujo Mercado Pago y de acordar el contrato/idempotencia. Los logs de auditoría no se exponen como endpoint público en v1.

## 4. Seguridad y configuración

- Variables de entorno validadas al iniciar: `NODE_ENV`, `PORT`, `MONGODB_URI`, secretos/keys JWT, `CORS_ORIGINS`, `CLIENT_BASE_URL`, configuración FCM y SMTP. No registrar valores de estas variables.
- MongoDB con TLS/verificación de certificado en producción; cierre explícito de la conexión al apagar.
- HTTPS en producción mediante terminación TLS de infraestructura confiable; Express configurará `trust proxy` solo según el despliegue. No confiar en encabezados proxy arbitrarios.
- `helmet`, CORS con allowlist, límite de cuerpo JSON, rate-limit para login/registro/refresh, validación de parámetros/cuerpos y handler central de errores.
- Contraseñas con Argon2id y comparación resistente a timing. JWT con `jose`, algoritmos/claims explícitos, audience/issuer y rotación/revocación de refresh por hash.
- Propuesta inicial de expiración: access token 15 min, refresh 7 días; rotación en cada refresh y revocación de la sesión si se reutiliza un token anterior.
- Logs estructurados con redacción de `authorization`, cookies, contraseñas, tokens, datos bancarios y credenciales; auditoría de negocio separada del log operacional.
- Presenter JSON con allowlist de campos: no devolver `passwordHash`, hashes de refresh/invitación ni tokens FCM.

## 5. Integraciones

- **FCM:** encapsular en `integrations/push`; usar tokens ya asociados al usuario; probar con adaptador falso. Credenciales solo desde configuración/secret manager.
- **Correo de invitación:** SMTP genérico vía `nodemailer`; el token aleatorio se entrega al destinatario, se almacena solo como hash y vence a las 24 horas. Si SMTP no está configurado o falla, la API devuelve un error explícito y no confirma el envío.
- **Mercado Pago:** primera tarea de esta línea será validar documentación oficial, OAuth/scopes y soporte real de transferencias a CBU en sandbox. No instalar SDK ni habilitar pagos antes de esa validación. Si el proveedor no permite el flujo elegido, detenerse para que el usuario decida.
- **MongoDB:** `Mongoose` ya es dependencia; los repositorios reciben una conexión compartida y no acceden a URI global directamente.

## 6. Dependencias propuestas (requieren aprobación)

- Runtime: `express`, `jose`, `argon2`, `zod`, `helmet`, `cors`, `express-rate-limit`, `pino`, `dotenv` y `nodemailer`; `mongoose` ya está instalado.
- Tipos de desarrollo para Node/Express/CORS donde no vengan incluidos.
- `firebase-admin` solo en la tarea de integración FCM.
- SDK de Mercado Pago solo si la validación confirma un endpoint/producto apropiado.

Cada dependencia se justificará en el plan y se instalará únicamente después de la aprobación.

## 7. Fases y dependencias de trabajo

1. **Aprobación:** usuario aprueba/corrige `spec.md` y este plan. Sin esta aprobación no comienza el código de la API.
2. **Gate Mercado Pago:** verificar documentación y sandbox; documentar resultado. Si no es compatible, pedir decisión antes de continuar con pagos.
3. **Servidor base:** Express, `app.ts`, `server.ts`, env validation, conexión Mongo con TLS, health route y apagado ordenado.
4. **Capa HTTP:** presenters JSON, validación, CORS, Helmet, rate limits, errores homogéneos y logger con redacción.
5. **Auth y hogares:** register, login, refresh/logout, refresh rotation, roles, invitaciones de un uso y autorización por hogar.
6. **Gastos y auditoría:** repositorios/servicios/controladores, exactitud de importes, aprobación/rechazo, políticas de edición y eventos de auditoría.
7. **Push:** endpoints de registro/eliminación de dispositivo e integración FCM aislada.
8. **Pagos:** solo tras gate aprobado; OAuth por usuario, consentimiento explícito, idempotencia, estados y pruebas sandbox; nunca transferencias reales en CI.
9. **Verificación:** pruebas unitarias, integración Mongo aislada, contratos HTTP, build, prueba de arranque y revisión del límite de 300 líneas.

## 8. Estrategia de pruebas

- Unit tests para servicios, políticas de autorización, división exacta y transiciones.
- Tests HTTP para status/JSON, autenticación, errores y acceso entre hogares; mocks de servicios externos.
- Integración de repositorios contra MongoDB de prueba, sin requerir datos de producción.
- Pruebas FCM/Mercado Pago mediante adaptadores fake y sandbox cuando esté autorizado.
- `npm test` y `npm run build`; revisar todos los archivos de código y pruebas para el límite de líneas.

## 9. Decisiones y límites antes de implementar

- Confirmar expiraciones propuestas de JWT y respuesta JSON.
- Proveer por configuración los orígenes permitidos del cliente; no incorporar valores secretos en el repositorio ni en esta conversación.
- Validar las capacidades de Mercado Pago antes de diseñar endpoints de pagos o almacenar OAuth.
