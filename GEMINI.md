# GEMINI.md — AppGastos

Instrucciones de workspace para **Antigravity** en el proyecto **AppGastos**.

## Reglas principales

- Aplica **Spec-Driven Development (SDD)**: no implementes nuevas funcionalidades sin especificación aprobada en `specs/<NNN>/spec.md`.
- Respeta la constitución técnica en `docs/constitution.md` y las pautas globales en `AGENTS.md`.
- Usa la skill `.agents/skills/sdd-workflow/SKILL.md` para guiar cada iteración (`spec` -> `plan` -> `tasks` -> `implement`).
- Aplica modularidad para evitar código monolítico; ningún archivo de código fuente o pruebas debe superar 300 líneas físicas.
- Mantén el código en `src/` y las pruebas en `tests/`.
- Antes de cerrar cada iteración, actualiza obligatoriamente `MEMORY.md` con cambios, decisiones, validaciones y pendientes, conforme a `AGENTS.md`.
