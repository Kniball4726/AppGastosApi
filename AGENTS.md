# AGENTS.md — AppGastos

Guía operativa para agentes de IA y colaboradores que trabajen en **AppGastos** siguiendo Spec-Driven Development (SDD).

## Principios de trabajo SDD

1. **Primero la especificación:** Ninguna funcionalidad se implementa sin una especificación aprobada en `specs/<NNN>/spec.md`.
2. **Constitución del proyecto:** Respetar siempre las reglas de arquitectura, calidad y estilo definidas en `docs/constitution.md`.
3. **Modularidad:** Diseñar módulos cohesivos y de responsabilidad única; evitar código monolítico. Ningún archivo de código fuente o pruebas puede superar 300 líneas físicas. Dividir archivos antes de exceder el límite; excluir únicamente archivos generados, dependencias de terceros y lockfiles.
4. **Flujo obligatorio por iteración:**
   - Definir alcance y requisitos en `specs/<NNN>/spec.md`.
   - Diseñar la solución técnica en `specs/<NNN>/plan.md`.
   - Desglosar y ejecutar tareas verificables en `specs/<NNN>/tasks.md`.
   - Validar con pruebas automatizadas en `tests/`.
5. **Memoria viva obligatoria:** Antes de cerrar cada iteración, actualizar `MEMORY.md` con las decisiones tomadas, cambios relevantes, validaciones ejecutadas y asuntos pendientes. Esta actualización es un paso obligatorio del flujo SDD, incluso si no hubo nuevas decisiones arquitectónicas.

## Estructura del repositorio

- `GEMINI.md`, `.agents/rules/` y `.agents/skills/`: reglas y skills nativas del workspace para Antigravity.
- `docs/constitution.md`: principios inmutables, stack y estándares técnicos.
- `specs/`: especificaciones numeradas secuencialmente (`001/`, `002/`, `003/`...).
- `tests/`: pruebas unitarias, de integración y aceptación.
- `src/`: código fuente del proyecto.
