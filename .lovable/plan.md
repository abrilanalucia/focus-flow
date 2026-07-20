
# Personal OS → cuenta única en la nube + PWA instalable

Meta: añadir infraestructura (usuarios, backend, sync, instalación) sin tocar la lógica de priorización, matriz, calendario, clusters, historial ni modo enfoque, y sin rediseñar la interfaz.

Basado en tus respuestas:
- Login obligatorio (Google + Email/Password).
- Al primer login se migra automáticamente lo que hay en localStorage a la cuenta.
- No se agrega entidad "Notas".
- Sincronización por refresh on focus (sin realtime).

---

## 1. Backend — Lovable Cloud (Supabase)

Se habilita Lovable Cloud. Se crean las tablas por usuario (una fila = un item, `user_id` obligatorio, RLS estricto para que cada cuenta vea solo lo suyo):

```
categories(id, user_id, name, created_at)
actions(id, user_id, title, category, impact, urgency, complexity,
        duration, deadline, status, completed_at, created_at)
commitments(id, user_id, title, category, start_at, duration, created_at)
systems(id, user_id, title, category, duration,
        recurrence jsonb, start_date, track_history, completions jsonb,
        created_at)
```

- Historial = `actions` con `status = 'completed'` (misma tabla; no duplico datos).
- RLS: `auth.uid() = user_id` para SELECT/INSERT/UPDATE/DELETE en las 4 tablas.
- GRANTs a `authenticated` en cada tabla (según reglas del proyecto).

## 2. Autenticación

- Email + contraseña (nativo).
- Google (proveedor social gestionado).
- Rutas de la app pasan a estar detrás del gate `_authenticated` gestionado por la integración; se crea `/auth` con las dos opciones (login/registro/Google).
- Root layout escucha `onAuthStateChange` para invalidar cache al iniciar/cerrar sesión.

## 3. Migración de datos (única vez, primer login)

En cuanto la sesión queda activa por primera vez en un dispositivo:
1. Se lee el store `flowmatrix-store-v2` de localStorage.
2. Si la cuenta en la nube está vacía → se sube todo tal cual (categorías, acciones, compromisos, sistemas).
3. Si la cuenta ya tiene datos → se hace merge sin duplicar (por `id` existente; en conflicto gana la nube), y se suben solo los ids nuevos.
4. Se marca `migrated_v2 = true` en la cuenta (fila flag) para no repetir la migración en otros dispositivos.
5. Se limpia el localStorage de datos (se conservan solo preferencias UI: `theme`, `focusMode`, `categoryFilter`).

## 4. Sincronización

- Se reemplaza el store Zustand persistido por un cache en memoria alimentado por TanStack Query (que ya viene con el stack).
- Cada mutación (crear/editar/borrar/completar/toggle) escribe a Supabase vía server functions autenticadas y actualiza el cache localmente (optimista, para no perder la fluidez actual).
- **Refresh on focus**: refetch automático al volver la pestaña o abrir la app. Sin suscripciones realtime.
- Fallback offline básico: si una mutación falla por red, se reintenta al recuperar conexión (comportamiento estándar de React Query). No hay cola persistente compleja.

## 5. PWA instalable

- Manifest (`public/manifest.webmanifest`) con name, short_name, `display: "standalone"`, theme_color, background_color e íconos.
- Íconos generados (192, 512, maskable) coherentes con la estética actual.
- Head tags: `manifest`, `theme-color`, `apple-touch-icon`.
- **Sin service worker offline** (no lo pediste; añadirlo introduce cache stale y complica la sync). Instalable + responsive es suficiente para "usarla como app".
- Responsive: la app ya usa Tailwind; se ajustan puntos concretos (nav lateral colapsable en <768px, matriz con scroll horizontal en móvil, calendario con vista de día por defecto en móvil). Sin rediseño.

## 6. Lo que NO cambia

- `priorityScore`, `quadrantOf`, `systemAppliesOn`, `dayKey`, seed logic, `playBell()`, todas las vistas (Matriz, Calendario, Clusters, Historial, Modo Enfoque), formularios, drag & drop, filtros, temas frío/cálido.
- Las firmas de las funciones que hoy usan `useTaskStore` cambian su fuente (React Query hooks) pero devuelven los mismos shapes → componentes intactos salvo import.

---

## Detalles técnicos

**Archivos nuevos**
- Migración SQL con las 4 tablas + RLS + GRANTs + flag de migración.
- `src/routes/auth.tsx` (login/registro/Google).
- `src/routes/_authenticated/route.tsx` — lo gestiona la integración.
- `src/lib/items.functions.ts` — server functions CRUD autenticadas (`requireSupabaseAuth`) para actions, commitments, systems, categories.
- `src/lib/migration.ts` — sube localStorage a la cuenta la primera vez.
- `src/hooks/useItems.ts` — hooks React Query que reemplazan las lecturas de `useTaskStore`.
- `public/manifest.webmanifest` + íconos.

**Archivos refactorizados (mismo comportamiento)**
- `src/store/tasks.ts` → queda solo con UI state (`theme`, `focusMode`, `categoryFilter`) + selectores puros; las mutaciones delegan a hooks.
- `src/components/Shell.tsx`, `src/components/TaskForm.tsx`, `src/routes/index.tsx`, `calendar.tsx`, `clusters.tsx`, `history.tsx` → cambian imports para usar los nuevos hooks; JSX intacto.
- Rutas actuales se mueven a `src/routes/_authenticated/` (matriz sigue siendo `/`).
- `src/routes/__root.tsx` → añade manifest links, meta descriptivo, listener `onAuthStateChange`.
- `src/start.ts` → registra el `functionMiddleware` de bearer.

**Fuera de alcance**
- Notas (descartado).
- Realtime (descartado).
- Modo offline con service worker (no pedido; se puede añadir después).
- Reset password / verificación de email (se puede sumar en una segunda pasada si lo querés).

¿Confirmás para pasar a build?
