import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Shell } from "@/components/Shell";
import { TaskForm } from "@/components/TaskForm";
import { useTaskStore, priorityScore, type Task } from "@/store/tasks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Matriz Estratégica — FlowMatrix" },
      { name: "description", content: "Prioriza tareas por impacto y urgencia con scoring inteligente." },
    ],
  }),
  component: MatrixPage,
});

function MatrixPage() {
  const tasks = useTaskStore((s) => s.tasks);
  const focusMode = useTaskStore((s) => s.focusMode);
  const categoryFilter = useTaskStore((s) => s.categoryFilter);
  const setCategoryFilter = useTaskStore((s) => s.setCategoryFilter);
  const updateTask = useTaskStore((s) => s.updateTask);
  const setStatus = useTaskStore((s) => s.setStatus);
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const filtered = useMemo(() => {
    let xs = tasks.filter((t) => t.status !== "completed");
    if (categoryFilter) xs = xs.filter((t) => t.category === categoryFilter);
    if (focusMode) {
      const today = new Date();
      xs = xs.filter((t) => {
        if (!t.scheduledAt) return false;
        const d = new Date(t.scheduledAt);
        return d.toDateString() === today.toDateString();
      });
    }
    return xs;
  }, [tasks, categoryFilter, focusMode]);

  const categories = Array.from(new Set(tasks.map((t) => t.category)));
  const sorted = [...filtered].sort((a, b) => priorityScore(b) - priorityScore(a));

  const getComplexity = (t: Task) => t.complexity ?? t.impact;

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dragOffset.current = {
      x: e.clientX - (rect.left + rect.width / 2),
      y: e.clientY - (rect.top + rect.height / 2),
    };
  };

  const handleBoardDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    const board = boardRef.current;
    if (!id || !board) return;
    const rect = board.getBoundingClientRect();
    const px = (e.clientX - dragOffset.current.x - rect.left) / rect.width;
    const py = (e.clientY - dragOffset.current.y - rect.top) / rect.height;
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const urgency = Math.round(1 + clamp(px) * 9);
    const complexity = Math.round(1 + (1 - clamp(py)) * 9);
    updateTask(id, { urgency, complexity });
  };

  return (
    <Shell>
      <PageHeader
        title="Matriz Estratégica"
        subtitle="Posición continua por complejidad y urgencia. Arrastra libremente."
        action={
          <button
            onClick={() => { setEditing(null); setOpen(true); }}
            className="rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20"
          >
            + Nueva tarea
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Chip active={!categoryFilter} onClick={() => setCategoryFilter(null)}>Todas</Chip>
        {categories.map((c) => (
          <Chip key={c} active={categoryFilter === c} onClick={() => setCategoryFilter(c)}>{c}</Chip>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="surface relative aspect-[4/3] p-6">
          {/* Axes */}
          <div className="absolute inset-x-6 top-1/2 h-px bg-border" />
          <div className="absolute inset-y-6 left-1/2 w-px bg-border" />
          <Quadrant pos="top-left" label="Alto impacto / Baja urgencia" tone="planificar" />
          <Quadrant pos="top-right" label="Alto impacto / Alta urgencia" tone="hacer" />
          <Quadrant pos="bottom-left" label="Bajo impacto / Baja urgencia" tone="eliminar" />
          <Quadrant pos="bottom-right" label="Bajo impacto / Alta urgencia" tone="delegar" />
          <div className="absolute bottom-1 right-3 text-[10px] uppercase tracking-widest text-muted-foreground">urgencia →</div>
          <div className="absolute left-1 top-3 -rotate-90 origin-top-left text-[10px] uppercase tracking-widest text-muted-foreground" style={{ transformOrigin: 'top left' }}>← impacto</div>

          {/* Drop zones overlay for drag */}
          <div className="absolute inset-6 grid grid-cols-2 grid-rows-2">
            {[
              [2, 8], [8, 8],
              [2, 2], [8, 2],
            ].map(([u, i], idx) => (
              <div
                key={idx}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, u, i)}
                className="rounded-xl transition-colors hover:bg-foreground/5"
              />
            ))}
          </div>

          {sorted.map((t) => {
            const x = ((t.urgency - 1) / 9) * 100;
            const y = 100 - ((t.impact - 1) / 9) * 100;
            const critical = priorityScore(t) >= 7;
            return (
              <div
                key={t.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                onClick={() => { setEditing(t); setOpen(true); }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-xl px-3 py-1.5 text-xs font-medium shadow-lg transition-all duration-300 hover:scale-110 active:cursor-grabbing ${
                  critical
                    ? "bg-gradient-to-r from-accent to-primary text-primary-foreground ring-2 ring-accent/40"
                    : "glass text-foreground"
                }`}
                style={{ left: `calc(${x}% + 24px - ${x * 0.48}px)`, top: `calc(${y}% + 24px - ${y * 0.48}px)`, maxWidth: 160 }}
                title={`${t.title} · score ${priorityScore(t).toFixed(1)}`}
              >
                <span className="block truncate">{t.title}</span>
              </div>
            );
          })}
        </div>

        <aside className="surface p-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Top prioridad</h3>
          <ul className="space-y-2">
            {sorted.slice(0, 8).map((t) => (
              <li key={t.id} className="group flex items-center justify-between gap-2 rounded-xl bg-foreground/5 px-3 py-2 transition-all hover:bg-foreground/10">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{t.title}</div>
                  <div className="text-xs text-muted-foreground">{t.category} · score {priorityScore(t).toFixed(1)}</div>
                </div>
                <button
                  onClick={() => setStatus(t.id, "completed")}
                  className="rounded-lg bg-primary/10 px-2 py-1 text-xs text-primary opacity-0 transition-opacity group-hover:opacity-100"
                >
                  ✓
                </button>
              </li>
            ))}
            {sorted.length === 0 && (
              <li className="text-sm text-muted-foreground">No hay tareas pendientes.</li>
            )}
          </ul>
        </aside>
      </div>

      {open && <TaskForm initial={editing ?? undefined} onClose={() => setOpen(false)} />}
    </Shell>
  );
}

function Chip({ children, active, onClick }: { children: React.ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
        active ? "bg-primary/20 text-foreground" : "bg-foreground/5 text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function QuadLabel({
  pos,
  title,
  hint,
  emphasis,
}: {
  pos: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  title: string;
  hint: string;
  emphasis?: boolean;
}) {
  const map: Record<string, string> = {
    "top-left": "top-3 left-4 text-left",
    "top-right": "top-3 right-4 text-right",
    "bottom-left": "bottom-6 left-4 text-left",
    "bottom-right": "bottom-6 right-4 text-right",
  };
  return (
    <div className={`pointer-events-none absolute ${map[pos]} max-w-[45%]`}>
      <div className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${emphasis ? "text-foreground" : "text-foreground/70"}`}>
        {title}
      </div>
      <div className="mt-0.5 text-[10px] text-muted-foreground/80">{hint}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
