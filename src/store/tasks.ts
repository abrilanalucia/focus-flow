import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TaskStatus = "pending" | "in_progress" | "completed" | "postponed";
export type TaskType = "fixed" | "flexible";
export type Energy = "alta" | "baja";

export interface Task {
  id: string;
  title: string;
  category: string;
  impact: number; // 1-10
  urgency: number; // 1-10
  complexity?: number; // 1-10 (for strategic matrix Y axis)
  deadline: string | null; // ISO
  duration: number; // minutes
  energy: Energy;
  type: TaskType;
  status: TaskStatus;
  scheduledAt?: string | null; // ISO when auto/manually scheduled
  createdAt: string;
}

export type Theme = "cold" | "warm";

interface State {
  tasks: Task[];
  theme: Theme;
  focusMode: boolean;
  categoryFilter: string | null;
  addTask: (t: Omit<Task, "id" | "createdAt" | "status"> & Partial<Pick<Task, "status">>) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  setStatus: (id: string, status: TaskStatus) => void;
  setTheme: (t: Theme) => void;
  toggleFocus: () => void;
  setCategoryFilter: (c: string | null) => void;
  autoSchedule: () => void;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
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

export function priorityScore(t: Task): number {
  return t.impact * 0.5 + t.urgency * 0.3 + deadlineWeight(t.deadline) * 0.2;
}

const seed: Task[] = [
  {
    id: uid(),
    title: "Revisar propuesta cliente",
    category: "Trabajo",
    impact: 9,
    urgency: 8,
    deadline: new Date(Date.now() + 36e5 * 30).toISOString(),
    duration: 60,
    energy: "alta",
    type: "flexible",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
  {
    id: uid(),
    title: "Clase de yoga",
    category: "Salud",
    impact: 6,
    urgency: 5,
    deadline: null,
    duration: 60,
    energy: "baja",
    type: "fixed",
    status: "pending",
    scheduledAt: (() => { const d = new Date(); d.setHours(18, 0, 0, 0); return d.toISOString(); })(),
    createdAt: new Date().toISOString(),
  },
  {
    id: uid(),
    title: "Estudiar para examen",
    category: "Estudio",
    impact: 8,
    urgency: 9,
    deadline: new Date(Date.now() + 36e5 * 48).toISOString(),
    duration: 90,
    energy: "alta",
    type: "flexible",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
  {
    id: uid(),
    title: "Llamar al banco",
    category: "Personal",
    impact: 3,
    urgency: 7,
    deadline: new Date(Date.now() + 36e5 * 12).toISOString(),
    duration: 15,
    energy: "baja",
    type: "flexible",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
  {
    id: uid(),
    title: "Leer libro",
    category: "Personal",
    impact: 5,
    urgency: 2,
    deadline: null,
    duration: 30,
    energy: "baja",
    type: "flexible",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
];

function isClient() {
  return typeof window !== "undefined";
}

function autoScheduleTasks(tasks: Task[]): Task[] {
  if (!isClient()) return tasks;
  // Build busy slots from fixed and already-scheduled tasks
  const dayStartHour = 8;
  const dayEndHour = 22;
  const horizonDays = 7;

  // collect busy
  const busy: Array<{ start: number; end: number }> = [];
  tasks.forEach((t) => {
    if (t.scheduledAt && (t.type === "fixed" || t.status !== "completed")) {
      const s = new Date(t.scheduledAt).getTime();
      busy.push({ start: s, end: s + t.duration * 60000 });
    }
  });

  // tasks to schedule: flexible & pending without scheduledAt OR rescheduling postponed
  const queue = tasks
    .filter((t) => t.type === "flexible" && t.status !== "completed")
    .sort((a, b) => priorityScore(b) - priorityScore(a));

  const updated = [...tasks];

  // For each day, compute available minutes cap (70%)
  const usedPerDay = new Map<string, number>();
  const capPerDay = (dayEndHour - dayStartHour) * 60 * 0.7;

  function dayKey(ms: number) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }

  // pre-fill used minutes from existing busy
  busy.forEach((b) => {
    const k = dayKey(b.start);
    usedPerDay.set(k, (usedPerDay.get(k) ?? 0) + (b.end - b.start) / 60000);
  });

  function findSlot(durationMin: number, energy: Energy): number | null {
    const now = Date.now();
    for (let d = 0; d < horizonDays; d++) {
      const day = new Date();
      day.setDate(day.getDate() + d);
      day.setHours(dayStartHour, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(dayEndHour, 0, 0, 0);
      const k = dayKey(day.getTime());
      const used = usedPerDay.get(k) ?? 0;
      if (used + durationMin > capPerDay) continue;

      // For high energy prefer mornings
      let cursor = energy === "alta" ? day.getTime() : day.getTime() + 4 * 36e5;
      if (d === 0 && cursor < now) cursor = Math.ceil(now / (15 * 60000)) * (15 * 60000);

      while (cursor + durationMin * 60000 <= dayEnd.getTime()) {
        const slotEnd = cursor + durationMin * 60000;
        const conflict = busy.find((b) => !(slotEnd <= b.start || cursor >= b.end));
        if (!conflict) {
          busy.push({ start: cursor, end: slotEnd });
          usedPerDay.set(k, used + durationMin);
          return cursor;
        }
        cursor = conflict.end;
      }
    }
    return null;
  }

  for (const t of queue) {
    if (t.scheduledAt) {
      // already placed; keep
      continue;
    }
    const slot = findSlot(t.duration, t.energy);
    if (slot) {
      const idx = updated.findIndex((u) => u.id === t.id);
      if (idx >= 0) updated[idx] = { ...updated[idx], scheduledAt: new Date(slot).toISOString() };
    }
  }

  return updated;
}

export const useTaskStore = create<State>()(
  persist(
    (set, get) => ({
      tasks: seed,
      theme: "cold",
      focusMode: false,
      categoryFilter: null,
      addTask: (t) => {
        const task: Task = {
          id: uid(),
          status: "pending",
          createdAt: new Date().toISOString(),
          ...t,
        } as Task;
        set({ tasks: autoScheduleTasks([...get().tasks, task]) });
      },
      updateTask: (id, patch) =>
        set({ tasks: autoScheduleTasks(get().tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))) }),
      deleteTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      setStatus: (id, status) =>
        set({
          tasks: get().tasks.map((t) => (t.id === id ? { ...t, status } : t)),
        }),
      setTheme: (t) => set({ theme: t }),
      toggleFocus: () => set({ focusMode: !get().focusMode }),
      setCategoryFilter: (c) => set({ categoryFilter: c }),
      autoSchedule: () => set({ tasks: autoScheduleTasks(get().tasks) }),
    }),
    { name: "flowmatrix-store" },
  ),
);