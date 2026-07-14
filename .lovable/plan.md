
# Plan: FlowMatrix → Personal OS maduro

Reutilizamos la estructura, estética y componentes ya existentes. Toda la lógica de tipos, priorización y vistas se refactoriza alrededor de un modelo de datos unificado con tres clases de elemento.

## 1. Modelo de datos (src/store/tasks.ts)

Reemplazar `TaskType = "fixed" | "flexible"` por un discriminador `kind = "action" | "commitment" | "system"`. Unificado en un solo store para simplificar persistencia y filtros.

```ts
type Kind = "action" | "commitment" | "system";
type Category = { id: string; name: string };

interface Action  { kind:"action"; id; title; category; impact; urgency; complexity; duration; deadline?; status; createdAt }
interface Commitment { kind:"commitment"; id; title; category; startAt; duration; createdAt }
interface System  {
  kind:"system"; id; title; category; duration;
  recurrence: { type:"daily"|"weekly"; days?: number[]; time: "HH:mm" };
  startDate: ISO;                 // desde cuándo aplica (fecha de creación/edición)
  trackHistory: boolean;          // true = hábito (registra cumplimiento); false = horario (solo muestra)
  completions: Record<string,boolean>; // "YYYY-MM-DD" → true si se marcó hecho ese día
  createdAt;
}
```

Cambios en el store:
- `categories: Category[]` persistidas (autocompletado tipo Notion).
- Reemplazo del `seed` por uno nuevo con ejemplos de cada tipo (reset limpio: bump del `name` en `persist` a `flowmatrix-store-v2` para invalidar datos previos sin código de migración).
- Eliminar `autoScheduleTasks` (ya no aplica: Acciones no van al calendario, Compromisos y Sistemas ya traen su hora).
- `priorityScore` se conserva pero solo se aplica a Acciones.
- Nuevas acciones del store: `addCategory`, `completeAction(id)` (mueve a historial), `toggleSystemDone(id, dateKey)`, `getRoutinesForDay(date)`, `getCommitmentsInRange`, `expandSystemOccurrences(range)`.

## 2. Formulario de creación (menú previo)

- Botón "+ Nuevo" abre un pequeño popover con 3 opciones: Acción / Compromiso / Sistema.
- Cada elección abre `TaskForm` con los campos relevantes al `kind` (los campos comunes se comparten; los específicos son condicionales). Un solo componente, formulario controlado por `kind`.
- Campo Categoría: `Combobox` que lee `categories` del store; permite tipear nueva → se guarda y queda disponible.
- El mismo formulario sirve para edición; el `kind` queda fijo tras crear.

## 3. Matriz Estratégica (src/routes/index.tsx)

Cambios mínimos:
- Filtrar `tasks.filter(t => t.kind === "action")` antes del render.
- Al soltar una tarjeta, sobrescribir `impact`/`urgency`/`complexity` (ya lo hace) → la checklist lateral se reordena automáticamente por el mismo `priorityScore`.
- Deadline objetivo sobre urgencia subjetiva: en `priorityScore` incrementar peso del `deadlineWeight` cuando falten <24h (ya se hace vía tabla).

## 4. Checklist lateral

- Solo Acciones activas, ordenadas por `priorityScore`.
- Botón "✓" ejecuta `completeAction(id)`:
  1. Reproduce campana (WebAudio, ver §8).
  2. Marca `status = "completed"` y la envía al historial (no aparece más en la lista activa).
  3. La siguiente Acción sube automáticamente por reordenamiento.
- Nueva ruta oculta `/history` accesible desde un enlace pequeño ("Historial") en el header de la checklist.

## 5. Calendario (src/routes/calendar.tsx)

- Muestra Compromisos + ocurrencias de Sistemas (expandidas en el rango visible desde `startDate`).
- Solapamiento tipo Google Calendar: cuando dos bloques comparten franja, se dibujan lado a lado con anchos iguales (algoritmo simple de "columnas" por franja).
- Edición de un Sistema: la nueva regla se aplica **desde la fecha de edición** (se guarda `startDate = today`; las ocurrencias previas quedan como estaban en el historial de `completions`).
- Cada ocurrencia de Sistema con `trackHistory: true` es clickeable:
  - Click → `toggleSystemDone(id, dateKey)` → la tarjeta se desvanece con animación suave.
  - Solo quedan visibles los hábitos **no cumplidos** en cada día → el calendario funciona como historial gráfico navegable hacia atrás.
- Sistemas con `trackHistory: false` (ej. horario universitario) se muestran siempre; no se pueden marcar.

## 6. Clusters (bandeja de entrada)

- Se conserva la vista actual completa.
- Se añade: filtro de segmento "Activos / Completados" arriba, y muestra los tres kinds (badge de color según kind).
- Categoría en el formulario ya viene con autocompletado del store (§2).

## 7. Rutinas de Hoy

Según la respuesta de la usuaria, no es una ruta separada: la información vive en el Calendario (ocurrencias del día + click para cumplir). Añadimos únicamente:
- Un widget compacto "Rutinas de hoy" arriba de la Matriz mostrando los Sistemas de hoy no cumplidos, con el mismo click → completar (sincroniza con Calendario porque ambos leen `completions`).
- Sin ruta nueva, sin lógica duplicada.

## 8. Modo Enfoque

- Al activar `focusMode`, el `Shell` renderiza una vista alternativa:
  - Oculta nav lateral, checklist, clusters, rutinas.
  - Muestra únicamente una **lista vertical minimalista** con las Acciones "Críticas" (urgencia≥7 y complejidad≥7) + "Operativas" (urgencia≥7, complejidad<7), ordenadas por `priorityScore`.
  - Tipografía grande, mucho aire, mismos tokens de color (frío/cálido).
- Botón flotante fijo (esquina superior derecha) siempre visible para salir del modo → toggle del mismo estado ya existente.

## 9. Audio de dopamina

- `src/lib/bell.ts`: función `playBell()` que crea un `AudioContext` on-demand, dispara dos osciladores (fundamental + quinta) con envolvente exponencial corta. Sin assets, sin descargas.
- Se llama desde `completeAction` y opcionalmente desde `toggleSystemDone` (hábito cumplido).

## 10. Migración

Reset con seed nuevo:
- Cambiar `persist({ name: "flowmatrix-store-v2" })` → los datos del MVP anterior se descartan automáticamente al primer arranque.
- Seed inicial: 3 Acciones, 2 Compromisos, 2 Sistemas (uno horario, uno hábito), 4 categorías.

## Archivos afectados

- `src/store/tasks.ts` — reescritura del modelo, categorías, helpers de recurrencia, remover auto-schedule.
- `src/components/TaskForm.tsx` — condicional por `kind`, combobox de categorías.
- `src/components/Shell.tsx` — menú previo "+ Nuevo", vista alterna Modo Enfoque, botón flotante de salida, link a Rutinas de Hoy (widget).
- `src/routes/index.tsx` — filtrar solo Acciones; añadir widget "Rutinas de hoy"; checklist con `completeAction` + campana.
- `src/routes/calendar.tsx` — expansión de Sistemas, layout lado a lado en colisiones, click-to-complete con fade, navegación de días.
- `src/routes/clusters.tsx` — filtro Activos/Completados, badges por kind.
- `src/routes/history.tsx` — nueva ruta simple (lista de acciones completadas).
- `src/lib/bell.ts` — nuevo, WebAudio.

## Fuera de alcance (confirmado)

- Recurrencias avanzadas tipo RRULE (mensual, saltos, fin de recurrencia).
- Historial de rachas más allá del propio calendario.
- Sistema de notificaciones/alertas.

¿Confirmas para pasar a build?
