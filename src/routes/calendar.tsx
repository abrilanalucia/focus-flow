import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { PageHeader } from "@/routes/index";
import { TaskForm } from "@/components/TaskForm";
import { useTaskStore, type Task } from "@/store/tasks";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "Calendario inteligente — FlowMatrix" },
      { name: "description", content: "Auto-scheduling de tareas en bloques fijos y flexibles." },
    ],
  }),
  component: CalendarPage,
});

const DAY_START = 8;
const DAY_END = 22;
const SLOT_H = 48; // px per hour

function startOfWeek(d: Date) {
  const x = new Date(d);
  const day = x.getDay() === 0 ? 6 : x.getDay() - 1;
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

function CalendarPage() {
  const tasks = useTaskStore((s) => s.tasks);
  const autoSchedule = useTaskStore((s) => s.autoSchedule);
  const updateTask = useTaskStore((s) => s.updateTask);
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));

  const days = useMemo(() => Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  }), [weekStart]);

  const scheduled = tasks.filter((t) => t.scheduledAt && t.status !== "completed");

  const onDropDay = (e: React.DragEvent, day: Date) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (!id) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = e.clientY - rect.top;
    const hour = DAY_START + y / SLOT_H;
    const slot = new Date(day);
    slot.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0);
    updateTask(id, { scheduledAt: slot.toISOString(), type: "fixed" });
  };

  const fmtDate = (d: Date) => d.toLocaleDateString("es", { weekday: "short", day: "numeric" });

  return (
    <Shell>
      <PageHeader
        title="Calendario Inteligente"
        subtitle="Bloques fijos y dinámicos auto-asignados según prioridad."
        action={
          <div className="flex gap-2">
            <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">←</button>
            <button onClick={() => setWeekStart(startOfWeek(new Date()))} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">Hoy</button>
            <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">→</button>
            <button onClick={autoSchedule} className="rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20">
              ⚡ Auto-organizar
            </button>
          </div>
        }
      />

      <div className="surface overflow-hidden">
        <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))] border-b border-border">
          <div />
          {days.map((d, i) => {
            const today = d.toDateString() === new Date().toDateString();
            return (
              <div key={i} className={`px-2 py-3 text-center text-xs ${today ? "text-primary font-semibold" : "text-muted-foreground"}`}>
                {fmtDate(d)}
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))]">
          <div>
            {Array.from({ length: DAY_END - DAY_START }).map((_, h) => (
              <div key={h} style={{ height: SLOT_H }} className="border-b border-border/40 pr-2 text-right text-[10px] text-muted-foreground">
                {String(DAY_START + h).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {days.map((day, di) => {
            const dayTasks = scheduled.filter((t) => new Date(t.scheduledAt!).toDateString() === day.toDateString());
            return (
              <div
                key={di}
                className="relative border-l border-border/40"
                style={{ height: SLOT_H * (DAY_END - DAY_START) }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDropDay(e, day)}
              >
                {Array.from({ length: DAY_END - DAY_START }).map((_, h) => (
                  <div key={h} style={{ height: SLOT_H }} className="border-b border-border/30" />
                ))}
                {dayTasks.map((t) => {
                  const d = new Date(t.scheduledAt!);
                  const top = ((d.getHours() + d.getMinutes() / 60) - DAY_START) * SLOT_H;
                  const h = (t.duration / 60) * SLOT_H;
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                      onClick={() => { setEditing(t); setOpen(true); }}
                      className={`absolute left-1 right-1 cursor-pointer overflow-hidden rounded-lg px-2 py-1 text-xs shadow-md transition-all hover:scale-[1.02] ${
                        t.type === "fixed"
                          ? "bg-gradient-to-br from-accent/80 to-accent/40 text-accent-foreground"
                          : "bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground"
                      }`}
                      style={{ top, height: Math.max(h, 24) }}
                    >
                      <div className="truncate font-medium">{t.title}</div>
                      <div className="truncate text-[10px] opacity-80">{t.duration}min · {t.category}</div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {open && <TaskForm initial={editing ?? undefined} onClose={() => setOpen(false)} />}
    </Shell>
  );
}