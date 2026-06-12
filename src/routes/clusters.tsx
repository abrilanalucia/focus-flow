import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { PageHeader } from "@/routes/index";
import { TaskForm } from "@/components/TaskForm";
import { useTaskStore, priorityScore, type Task, type TaskStatus } from "@/store/tasks";

export const Route = createFileRoute("/clusters")({
  head: () => ({
    meta: [
      { title: "Clusters — FlowMatrix" },
      { name: "description", content: "Crea y agrupa tareas por categoría y proyecto." },
    ],
  }),
  component: ClustersPage,
});

const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  completed: "Completada",
  postponed: "Pospuesta",
};

function ClustersPage() {
  const tasks = useTaskStore((s) => s.tasks);
  const setStatus = useTaskStore((s) => s.setStatus);
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((t) => {
      if (!map.has(t.category)) map.set(t.category, []);
      map.get(t.category)!.push(t);
    });
    map.forEach((arr) => arr.sort((a, b) => priorityScore(b) - priorityScore(a)));
    return Array.from(map.entries());
  }, [tasks]);

  const onDrop = (e: React.DragEvent, category: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (id) updateTask(id, { category });
  };

  return (
    <Shell>
      <PageHeader
        title="Clusters"
        subtitle="Organiza por categoría o proyecto. Arrastra para reagrupar."
        action={
          <button
            onClick={() => { setEditing(null); setOpen(true); }}
            className="rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20"
          >
            + Nueva tarea
          </button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {grouped.map(([cat, items]) => (
          <div
            key={cat}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, cat)}
            className="surface p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight">{cat}</h3>
              <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs text-muted-foreground">{items.length}</span>
            </div>
            <ul className="space-y-2">
              {items.map((t) => (
                <li
                  key={t.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className={`group rounded-xl border border-border/60 bg-background/30 p-3 transition-all hover:bg-background/50 ${
                    t.status === "completed" ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={() => { setEditing(t); setOpen(true); }} className="min-w-0 flex-1 text-left">
                      <div className={`truncate text-sm font-medium ${t.status === "completed" ? "line-through" : ""}`}>{t.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">I{t.impact}</span>
                        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-accent">U{t.urgency}</span>
                        <span className="rounded-full bg-foreground/5 px-2 py-0.5">{t.duration}min</span>
                        <span className="rounded-full bg-foreground/5 px-2 py-0.5">⚡{priorityScore(t).toFixed(1)}</span>
                      </div>
                    </button>
                    <button onClick={() => deleteTask(t.id)} className="rounded-md px-1.5 py-0.5 text-xs text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100">
                      ✕
                    </button>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(t.id, s)}
                        className={`flex-1 rounded-md px-1.5 py-1 text-[10px] transition-all ${
                          t.status === s ? "bg-primary/20 text-foreground" : "bg-foreground/5 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
              {items.length === 0 && <li className="text-sm text-muted-foreground">Sin tareas.</li>}
            </ul>
          </div>
        ))}
      </div>

      {open && <TaskForm initial={editing ?? undefined} onClose={() => setOpen(false)} />}
    </Shell>
  );
}