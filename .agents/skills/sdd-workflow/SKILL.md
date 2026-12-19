---
name: sdd-workflow
description: >-
  Ejecuta el flujo de Spec-Driven Development (spec -> plan -> tasks -> implement)
  en AppGastos respetando la constitución del proyecto y actualizando MEMORY.md.
---

# Flujo SDD — AppGastos

Usa esta skill cuando vayas a especificar, planificar o implementar una nueva iteración en **AppGastos**.

## Procedimiento obligatorio

1. **Leer contexto:** Revisa `AGENTS.md`, `MEMORY.md` y `docs/constitution.md`.
2. **Especificar (`spec.md`):** Define objetivos, no objetivos, requisitos funcionales/no funcionales y criterios de aceptación en `specs/<NNN>/spec.md`.
3. **Planificar (`plan.md`):** Diseña la arquitectura modular dentro de `src/`, contratos e interfaces y estrategia de pruebas en `specs/<NNN>/plan.md`.
4. **Desglosar (`tasks.md`):** Crea tareas pequeñas y verificables en `specs/<NNN>/tasks.md`.
5. **Implementar y verificar:** Escribe código modular en `src/`, agrega pruebas en `tests/`, ejecútalas en verde y refactoriza. Ningún archivo de código fuente o pruebas debe superar 300 líneas físicas.
6. **Actualizar memoria antes de cerrar:** Actualiza obligatoriamente `MEMORY.md` con decisiones, cambios relevantes, validaciones ejecutadas y asuntos pendientes, incluso si no hubo nuevas decisiones arquitectónicas. La iteración no está completa hasta hacerlo.
