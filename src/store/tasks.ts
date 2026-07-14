import { create } from "zustand";
import { persist } from "zustand/middleware";

// ============================================================
// Personal OS — modelo de datos
// Tres tipos de elemento: Acción, Compromiso y Sistema.
// ============================================================

export type Kind = "action" | "commitment" | "system";
export type ActionStatus = "pending" | "completed";
export type Theme = "cold" | "warm";

export interface BaseItem {
  id: string;
  kind: Kind;
  title: string;
  category: string;
  createdAt: string;
}

/** Acción: tarea única priorizable. Vive en Matriz y Checklist. */
export interface Action extends BaseItem {
  kind: "action";
  impact: number; // 1-10
  urgency: number; // 1-10
  complexity: number; // 1-10 (eje Y de la matriz)
  duration: number; // minutos (estimada)
  deadline: string | null; // ISO
  status: ActionStatus;
  completedAt?: string | null;
}

/** Compromiso: evento con fecha/hora exacta. Vive solo en Calendario. */
export interface Commitment extends BaseItem {
  kind: "commitment";
  startAt: string; // ISO
  duration: number; // minutos
}

export type RecurrenceType = "daily" | "weekly";

export interface Recurrence {
  type: RecurrenceType;
  /** Para "weekly": índices 0=domingo … 6=sábado. */
  days?: number[];
  /** Hora local "HH:mm". */
  time: string;
}

/** Sistema: actividad recurrente. Vive en Calendario y Rutinas de Hoy. */
export interface System extends BaseItem {
  kind: "system";
  duration: number; // minutos
  recurrence: Recurrence;
  /** Desde cuándo aplica la recurrencia (fecha ISO local, día). */
  startDate: string;
  /**
   * true  = hábito (registrable, se desvanece al cumplirse en el día).
   * false = horario fijo (siempre visible; no se marca).
   */
  trackHistory: boolean;
  /** Registro de cumplimiento diario: "YYYY-MM-DD" -> true. */
  completions: Record<string, boolean>;
}

export type Item = Action | Commitment | System;

export interface Category {
  id: string;
  name: string;
}

// ------------------------------------------------------------
// Utilidades
// ------------------------------------------------------------

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function deadlineWeight(deadline: string | null): number {
  if (!deadline) return 0;
  const hours = (new Date(deadline).getTime() - Date.now()) / 36e5;
  if (hours <= 0) return 10;
  if (hours <= 24) return 10;
  if (hours <= 72) return 8;
  if (hours <= 168) return 6;
  if (hours <= 336) return 4;
  return 2;
}

/**
 * Priorización de Acciones.
 * Deadline objetivo domina sobre urgencia subjetiva.
 */
export function priorityScore(a: Action): number {
  return a.impact * 0.4 + a.urgency * 0.25 + deadlineWeight(a.deadline) * 0.35;
}

/** Clasifica la Acción en cuadrantes de la matriz. */
export type Quadrant = "critical" | "strategic" | "operational" | "optional";
export function quadrantOf(a: Action): Quadrant {
  const hiU = a.urgency >= 7;
  const hiC = a.complexity >= 7;
  if (hiU && hiC) return "critical";
  if (!hiU && hiC) return "strategic";
  if (hiU && !hiC) return "operational";
  return "optional";
}

/** Comprueba si un sistema aplica en la fecha dada. */
export function systemAppliesOn(sys: System, date: Date): boolean {
  const start = new Date(sys.startDate);
  start.setHours(0, 0, 0, 0);
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  if (d.getTime() < start.getTime()) return false;
  if (sys.recurrence.type === "daily") return true;
  const days = sys.recurrence.days ?? [];
  return days.includes(d.getDay());
}

/** Devuelve la fecha ISO del sistema ese día (con la hora de la recurrencia). */
export function systemDateTime(sys: System, date: Date): Date {
  const [hh, mm] = sys.recurrence.time.split(":").map((x) => parseInt(x, 10));
  const d = new Date(date);
  d.setHours(hh || 0, mm || 0, 0, 0);
  return d;
}

// ------------------------------------------------------------
// Seed
// ------------------------------------------------------------

const today = new Date();
const startDateISO = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();

function inHours(h: number): string {
  return new Date(Date.now() + h * 36e5).toISOString();
}

const seedCategories: Category[] = [
  { id: uid(), name: "Trabajo" },
  { id: uid(), name: "Estudio" },
  { id: uid(), name: "Salud" },
  { id: uid(), name: "Personal" },
];

const seedItems: Item[] = [
  {
    id: uid(), kind: "action", title: "Revisar propuesta cliente", category: "Trabajo",
    impact: 9, urgency: 8, complexity: 7, duration: 60, deadline: inHours(30),
    status: "pending", createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "action", title: "Estudiar para examen", category: "Estudio",
    impact: 8, urgency: 9, complexity: 8, duration: 90, deadline: inHours(48),
    status: "pending", createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "action", title: "Llamar al banco", category: "Personal",
    impact: 3, urgency: 7, complexity: 2, duration: 15, deadline: inHours(12),
    status: "pending", createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "action", title: "Leer capítulo del libro", category: "Personal",
    impact: 5, urgency: 2, complexity: 3, duration: 30, deadline: null,
    status: "pending", createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "commitment", title: "Reunión con equipo", category: "Trabajo",
    startAt: (() => { const d = new Date(); d.setHours(15, 0, 0, 0); return d.toISOString(); })(),
    duration: 60, createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "commitment", title: "Cita médica", category: "Salud",
    startAt: (() => { const d = new Date(); d.setDate(d.getDate() + 2); d.setHours(11, 0, 0, 0); return d.toISOString(); })(),
    duration: 45, createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "system", title: "Meditar 10 min", category: "Salud",
    duration: 10, recurrence: { type: "daily", time: "07:00" },
    startDate: startDateISO, trackHistory: true, completions: {},
    createdAt: new Date().toISOString(),
  },
  {
    id: uid(), kind: "system", title: "Clase de cálculo", category: "Estudio",
    duration: 90, recurrence: { type: "weekly", days: [1, 3, 5], time: "10:00" },
    startDate: startDateISO, trackHistory: false, completions: {},
    createdAt: new Date().toISOString(),
  },
];

// ------------------------------------------------------------
// Store
// ------------------------------------------------------------

interface State {
  items: Item[];
  categories: Category[];
  theme: Theme;
  focusMode: boolean;
  categoryFilter: string | null;

  addItem: (item: Omit<Item, "id" | "createdAt"> & { id?: string }) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  deleteItem: (id: string) => void;

  addCategory: (name: string) => void;

  completeAction: (id: string) => void;
  reopenAction: (id: string) => void;
  toggleSystemDone: (id: string, dateKey: string) => void;

  setTheme: (t: Theme) => void;
  toggleFocus: () => void;
  setCategoryFilter: (c: string | null) => void;
}

export const useTaskStore = create<State>()(
  persist(
    (set, get) => ({
      items: seedItems,
      categories: seedCategories,
      theme: "cold",
      focusMode: false,
      categoryFilter: null,

      addItem: (item) => {
        const full = {
          id: item.id ?? uid(),
          createdAt: new Date().toISOString(),
          ...item,
        } as Item;
        // Registrar categoría si es nueva
        const cats = get().categories;
        if (full.category && !cats.some((c) => c.name.toLowerCase() === full.category.toLowerCase())) {
          set({ categories: [...cats, { id: uid(), name: full.category }] });
        }
        set({ items: [...get().items, full] });
      },

      updateItem: (id, patch) => {
        const cats = get().categories;
        if (patch.category && !cats.some((c) => c.name.toLowerCase() === patch.category!.toLowerCase())) {
          set({ categories: [...cats, { id: uid(), name: patch.category }] });
        }
        set({
          items: get().items.map((it) => (it.id === id ? ({ ...it, ...patch } as Item) : it)),
        });
      },

      deleteItem: (id) => set({ items: get().items.filter((it) => it.id !== id) }),

      addCategory: (name) => {
        const n = name.trim();
        if (!n) return;
        const cats = get().categories;
        if (cats.some((c) => c.name.toLowerCase() === n.toLowerCase())) return;
        set({ categories: [...cats, { id: uid(), name: n }] });
      },

      completeAction: (id) =>
        set({
          items: get().items.map((it) =>
            it.id === id && it.kind === "action"
              ? { ...it, status: "completed", completedAt: new Date().toISOString() }
              : it,
          ),
        }),

      reopenAction: (id) =>
        set({
          items: get().items.map((it) =>
            it.id === id && it.kind === "action"
              ? { ...it, status: "pending", completedAt: null }
              : it,
          ),
        }),

      toggleSystemDone: (id, key) =>
        set({
          items: get().items.map((it) => {
            if (it.id !== id || it.kind !== "system") return it;
            const completions = { ...it.completions };
            if (completions[key]) delete completions[key];
            else completions[key] = true;
            return { ...it, completions };
          }),
        }),

      setTheme: (t) => set({ theme: t }),
      toggleFocus: () => set({ focusMode: !get().focusMode }),
      setCategoryFilter: (c) => set({ categoryFilter: c }),
    }),
    { name: "flowmatrix-store-v2" },
  ),
);

// ------------------------------------------------------------
// Selectores útiles
// ------------------------------------------------------------

export function selectActions(items: Item[]): Action[] {
  return items.filter((i): i is Action => i.kind === "action");
}
export function selectCommitments(items: Item[]): Commitment[] {
  return items.filter((i): i is Commitment => i.kind === "commitment");
}
export function selectSystems(items: Item[]): System[] {
  return items.filter((i): i is System => i.kind === "system");
}