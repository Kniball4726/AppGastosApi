# Constitución del Proyecto — AppGastos

Este documento define las reglas no negociables de diseño, calidad y arquitectura para **AppGastos**.

## 1. Propósito y alcance

- **Tipo de desarrollo:** Backend API REST consumido por un cliente independiente.
- **Visión:** Facilitar el registro y seguimiento seguro de los gastos compartidos de un hogar.
- **Usuarios objetivo:** Miembros de hogares familiares que necesitan registrar gastos, acordar su división y hacer seguimiento de pagos.
- **Presentación:** La capa View del backend genera respuestas JSON; no se renderizan páginas HTML en Express. La interfaz visual pertenece al cliente separado.
- **Proceso de desarrollo:** Spec-Driven Development (SDD). Cada funcionalidad debe tener una especificación aprobada antes de planificarla e implementarla.

## 2. Stack tecnológico y estándares

- **Lenguaje / Runtime:** Node.js 20+ / TypeScript
- **API / persistencia:** Express / MongoDB.
- **Carpeta de código fuente:** `src/`
- **Carpeta de pruebas:** `tests/`
- **Convenciones de código:** TypeScript estricto, ESLint y Prettier.
- **Ejecución de pruebas:** `npm test` en `tests/`.

## 3. Reglas de arquitectura

- Contratos explícitos de entrada/salida, validación estricta en frontera, códigos de error homogéneos y lógica de negocio aislada del transporte HTTP/RPC.
- Separación clara de responsabilidades (dominio, aplicación, infraestructura).
- Modularidad obligatoria: módulos pequeños, cohesivos y testeables, con responsabilidades acotadas y dependencias explícitas. Evitar componentes monolíticos para favorecer la mantenibilidad.
- Ningún archivo de código fuente o pruebas creado o mantenido manualmente puede superar las 300 líneas físicas. Si alcanza ese límite, dividirlo por responsabilidades; los archivos generados, dependencias de terceros y archivos de lock quedan excluidos.
- Prohibido introducir dependencias externas sin justificarlas en `plan.md`.

## 4. Criterios de calidad y definición de terminado (DoD)

- [ ] Requisitos de `spec.md` cubiertos al 100%.
- [ ] Pruebas automatizadas en `tests/` pasando en verde.
- [ ] Los archivos de código respetan el máximo de 300 líneas.
- [ ] Documentación y `MEMORY.md` actualizados antes de cerrar cada iteración.
