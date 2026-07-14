import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Shell } from "@/components/Shell";
import { TaskForm } from "@/components/TaskForm";
import {
  useTaskStore, priorityScore, selectActions, selectSystems,
  systemAppliesOn, dayKey, type Action, type Item,
} from "@/store/tasks";
import { playBell, playChirp } from "@/lib/bell";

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
  const items = useTaskStore((s) => s.items);
  const categoryFilter = useTaskStore((s) => s.categoryFilter);
  const setCategoryFilter = useTaskStore((s) => s.setCategoryFilter);
  const updateItem = useTaskStore((s) => s.updateItem);
  const completeAction = useTaskStore((s) => s.completeAction);
  const toggleSystemDone = useTaskStore((s) => s.toggleSystemDone);
  const [editing, setEditing] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const actions = useMemo(() => {
    let xs = selectActions(items).filter((a) => a.status === "pending");
    if (categoryFilter) xs = xs.filter((a) => a.category === categoryFilter);
    return xs;
  }, [items, categoryFilter]);

  const categories = Array.from(new Set(selectActions(items).map((a) => a.category)));
  const sorted = [...actions].sort((a, b) => priorityScore(b) - priorityScore(a));

  // Rutinas de hoy (Sistemas hábito no cumplidos)
  const today = new Date();
  const todayKey = dayKey(today);
  const routinesToday = selectSystems(items)
    .filter((s) => s.trackHistory && systemAppliesOn(s, today) && !s.completions[todayKey])
    .sort((a, b) => a.recurrence.time.localeCompare(b.recurrence.time));

  const handleComplete = (id: string) => {
    playBell();
    completeAction(id);
  };

  const handleRoutineTick = (id: string) => {
    playChirp();
    toggleSystemDone(id, todayKey);
  };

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
    updateItem(id, { urgency, complexity } as Partial<Action>);
  };

  return (
    <Shell>
      <PageHeader
        title="Matriz Estratégica"
        subtitle="Acciones posicionadas por complejidad y urgencia. La checklist se reordena en vivo."
      />

      {routinesToday.length > 0 && (
        <div className="surface mb-4 flex flex-wrap items-center gap-3 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Rutinas de hoy</div>
          <div className="flex flex-wrap gap-2">
            {routinesToday.map((s) => (
              <button
                key={s.id}
                onClick={() => handleRoutineTick(s.id)}
                className="group rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs text-foreground transition-all hover:bg-accent/25"
                title="Marcar cumplida"
              >
                <span className="text-accent">○</span>{" "}
                <span className="font-medium">{s.title}</span>
                <span className="ml-1.5 text-muted-foreground">{s.recurrence.time}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Chip active={!categoryFilter} onClick={() => setCategoryFilter(null)}>Todas</Chip>
        {categories.map((c) => (
          <Chip key={c} active={categoryFilter === c} onClick={() => setCategoryFilter(c)}>{c}</Chip>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="surface relative overflow-hidden p-3">
          <div
            ref={boardRef}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
            onDrop={handleBoardDrop}
            className="relative aspect-[4/3] w-full rounded-2xl"
            style={{
              backgroundImage: `
                radial-gradient(ellipse at 85% 15%, color-mix(in oklab, var(--color-accent) 22%, transparent), transparent 55%),
                radial-gradient(ellipse at 15% 15%, color-mix(in oklab, var(--color-primary) 18%, transparent), transparent 55%),
                radial-gradient(ellipse at 85% 85%, color-mix(in oklab, var(--color-primary) 12%, transparent), transparent 55%),
                radial-gradient(ellipse at 15% 85%, color-mix(in oklab, var(--color-muted-foreground) 10%, transparent), transparent 55%),
                linear-gradient(180deg, color-mix(in oklab, var(--color-foreground) 3%, transparent), transparent)
              `,
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
                backgroundSize: "10% 10%",
              }}
            />

            <QuadLabel pos="top-left" title="Estratégicas" hint="Alta complejidad · Baja urgencia" />
            <QuadLabel pos="top-right" title="Críticas" hint="Alta complejidad · Alta urgencia" emphasis />
            <QuadLabel pos="bottom-left" title="Opcionales" hint="Baja complejidad · Baja urgencia" />
            <QuadLabel pos="bottom-right" title="Operativas" hint="Baja complejidad · Alta urgencia" />

            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
              urgencia  →
            </div>
            <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
              complejidad  →
            </div>

            {sorted.map((t) => {
              const c = t.complexity ?? t.impact;
              const x = ((t.urgency - 1) / 9) * 100;
              const y = 100 - ((c - 1) / 9) * 100;
              const score = priorityScore(t);
              const critical = t.urgency >= 7 && c >= 7;
              return (
                <div
                  key={t.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, t.id)}
                  onClick={() => { setEditing(t); setOpen(true); }}
                  className={`group absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-grab select-none rounded-2xl px-3 py-2 text-xs font-medium backdrop-blur-md transition-all duration-300 ease-out hover:z-20 hover:scale-[1.06] active:cursor-grabbing ${
                    critical
                      ? "bg-gradient-to-br from-accent/90 to-primary/90 text-primary-foreground shadow-[0_12px_40px_-12px_color-mix(in_oklab,var(--color-accent)_60%,transparent)] ring-1 ring-accent/50"
                      : "bg-card/70 text-foreground shadow-[0_8px_28px_-12px_rgba(0,0,0,0.45)] ring-1 ring-border/60"
                  }`}
                  style={{
                    left: `clamp(56px, ${x}%, calc(100% - 56px))`,
                    top: `clamp(28px, ${y}%, calc(100% - 28px))`,
                    maxWidth: 180,
                  }}
                >
                  <span className="block truncate">{t.title}</span>
                  <div className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-popover/95 px-3 py-2 text-[11px] text-popover-foreground shadow-xl ring-1 ring-border group-hover:block">
                    <div className="font-semibold">{t.title}</div>
                    <div className="mt-0.5 text-muted-foreground">
                      {t.category} · urg {t.urgency} · cmp {c} · score {score.toFixed(1)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="surface p-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Checklist priorizada</h3>
          <ul className="space-y-2">
            {sorted.map((t) => (
              <li key={t.id} className="group flex items-center justify-between gap-2 rounded-xl bg-foreground/5 px-3 py-2 transition-all hover:bg-foreground/10">
                <button onClick={() => { setEditing(t); setOpen(true); }} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-sm font-medium">{t.title}</div>
                  <div className="text-xs text-muted-foreground">{t.category} · score {priorityScore(t).toFixed(1)}</div>
                </button>
                <button
                  onClick={() => handleComplete(t.id)}
                  className="grid h-7 w-7 place-items-center rounded-full border border-primary/40 text-primary transition-all hover:bg-primary/20"
                  title="Completar (campana)"
                >
                  ✓
                </button>
              </li>
            ))}
            {sorted.length === 0 && (
              <li className="text-sm text-muted-foreground">No hay acciones pendientes.</li>
            )}
          </ul>
        </aside>
      </div>

      {open && editing && (
        <TaskForm kind={editing.kind} initial={editing} onClose={() => { setOpen(false); setEditing(null); }} />
      )}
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
  pos, title, hint, emphasis,
}: {
  pos: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  title: string; hint: string; emphasis?: boolean;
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
        <div className="surface relative overflow-hidden p-3">
          <div
            ref={boardRef}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
            onDrop={handleBoardDrop}
            className="relative aspect-[4/3] w-full rounded-2xl"
            style={{
              backgroundImage: `
                radial-gradient(ellipse at 85% 15%, color-mix(in oklab, var(--color-accent) 22%, transparent), transparent 55%),
                radial-gradient(ellipse at 15% 15%, color-mix(in oklab, var(--color-primary) 18%, transparent), transparent 55%),
                radial-gradient(ellipse at 85% 85%, color-mix(in oklab, var(--color-primary) 12%, transparent), transparent 55%),
                radial-gradient(ellipse at 15% 85%, color-mix(in oklab, var(--color-muted-foreground) 10%, transparent), transparent 55%),
                linear-gradient(180deg, color-mix(in oklab, var(--color-foreground) 3%, transparent), transparent)
              `,
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
                backgroundSize: "10% 10%",
              }}
            />

            <QuadLabel pos="top-left" title="Estratégicas" hint="Alta complejidad · Baja urgencia" />
            <QuadLabel pos="top-right" title="Críticas" hint="Alta complejidad · Alta urgencia" emphasis />
            <QuadLabel pos="bottom-left" title="Opcionales" hint="Baja complejidad · Baja urgencia" />
            <QuadLabel pos="bottom-right" title="Operativas" hint="Baja complejidad · Alta urgencia" />

            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
              urgencia  →
            </div>
            <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
              complejidad  →
            </div>

            {sorted.map((t) => {
              const c = getComplexity(t);
              const x = ((t.urgency - 1) / 9) * 100;
              const y = 100 - ((c - 1) / 9) * 100;
              const score = priorityScore(t);
              const critical = t.urgency >= 7 && c >= 7;
              return (
                <div
                  key={t.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, t.id)}
                  onClick={() => { setEditing(t); setOpen(true); }}
                  className={`group absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-grab select-none rounded-2xl px-3 py-2 text-xs font-medium backdrop-blur-md transition-all duration-300 ease-out hover:z-20 hover:scale-[1.06] active:cursor-grabbing ${
                    critical
                      ? "bg-gradient-to-br from-accent/90 to-primary/90 text-primary-foreground shadow-[0_12px_40px_-12px_color-mix(in_oklab,var(--color-accent)_60%,transparent)] ring-1 ring-accent/50"
                      : "bg-card/70 text-foreground shadow-[0_8px_28px_-12px_rgba(0,0,0,0.45)] ring-1 ring-border/60"
                  }`}
                  style={{
                    left: `clamp(56px, ${x}%, calc(100% - 56px))`,
                    top: `clamp(28px, ${y}%, calc(100% - 28px))`,
                    maxWidth: 180,
                  }}
                >
                  <span className="block truncate">{t.title}</span>
                  <div className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-popover/95 px-3 py-2 text-[11px] text-popover-foreground shadow-xl ring-1 ring-border group-hover:block">
                    <div className="font-semibold">{t.title}</div>
                    <div className="mt-0.5 text-muted-foreground">
                      {t.category} · urg {t.urgency} · cmp {c} · score {score.toFixed(1)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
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
