import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { PageHeader } from "@/routes/_authenticated/index";
import { TaskForm } from "@/components/TaskForm";
import { useTaskStore, type Item, type Kind } from "@/store/tasks";

export const Route = createFileRoute("/_authenticated/clusters")({
  head: () => ({
    meta: [
      { title: "Clusters — FlowMatrix" },
      { name: "description", content: "Bandeja de entrada agrupada por categoría." },
    ],
  }),
  component: ClustersPage,
});

const KIND_LABEL: Record<Kind, string> = {
  action: "Acción",
  commitment: "Compromiso",
  system: "Sistema",
};

function isCompleted(it: Item): boolean {
  if (it.kind === "action") return it.status === "completed";
  return false;
}

function ClustersPage() {
  const items = useTaskStore((s) => s.items);
  const updateItem = useTaskStore((s) => s.updateItem);
  const deleteItem = useTaskStore((s) => s.deleteItem);
  const reopenAction = useTaskStore((s) => s.reopenAction);
  const completeAction = useTaskStore((s) => s.completeAction);
  const [editing, setEditing] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);
  const [segment, setSegment] = useState<"active" | "completed">("active");
  const [kindFilter, setKindFilter] = useState<"all" | Kind>("all");

  const filtered = useMemo(() => {
    return items.filter((it) => {
      const completed = isCompleted(it);
      if (segment === "active" && completed) return false;
      if (segment === "completed" && !completed) return false;
      if (kindFilter !== "all" && it.kind !== kindFilter) return false;
      return true;
    });
  }, [items, segment, kindFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, Item[]>();
    filtered.forEach((it) => {
      if (!map.has(it.category)) map.set(it.category, []);
      map.get(it.category)!.push(it);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const onDrop = (e: React.DragEvent, category: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (id) updateItem(id, { category });
  };

  return (
    <Shell>
      <PageHeader
        title="Clusters"
        subtitle="Bandeja de entrada organizada por categoría."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-foreground/5 p-1">
          {(["active", "completed"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setSegment(v)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                segment === v ? "bg-primary/20 text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {v === "active" ? "Activos" : "Completados"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {(["all", "action", "commitment", "system"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKindFilter(k)}
              className={`rounded-full px-3 py-1 text-xs transition-all ${
                kindFilter === k ? "bg-accent/25 text-foreground" : "bg-foreground/5 text-muted-foreground hover:text-foreground"
              }`}
            >
              {k === "all" ? "Todos" : KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {grouped.map(([cat, list]) => (
          <div
            key={cat}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, cat)}
            className="surface p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight">{cat}</h3>
              <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs text-muted-foreground">{list.length}</span>
            </div>
            <ul className="space-y-2">
              {list.map((it) => {
                const completed = isCompleted(it);
                return (
                  <li
                    key={it.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", it.id)}
                    className={`group rounded-xl border border-border/60 bg-background/30 p-3 transition-all hover:bg-background/50 ${
                      completed ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => { setEditing(it); setOpen(true); }} className="min-w-0 flex-1 text-left">
                        <div className={`truncate text-sm font-medium ${completed ? "line-through" : ""}`}>{it.title}</div>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                          <span className={`rounded-full px-2 py-0.5 ${
                            it.kind === "action" ? "bg-primary/15 text-primary"
                            : it.kind === "commitment" ? "bg-accent/15 text-accent"
                            : "bg-foreground/10 text-foreground/80"
                          }`}>{KIND_LABEL[it.kind]}</span>
                          {it.kind === "action" && (
                            <>
                              <span className="rounded-full bg-foreground/5 px-2 py-0.5">I{it.impact} · U{it.urgency}</span>
                              <span className="rounded-full bg-foreground/5 px-2 py-0.5">{it.duration}min</span>
                            </>
                          )}
                          {it.kind === "commitment" && (
                            <span className="rounded-full bg-foreground/5 px-2 py-0.5">
                              {new Date(it.startAt).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                          {it.kind === "system" && (
                            <span className="rounded-full bg-foreground/5 px-2 py-0.5">
                              {it.recurrence.type === "daily" ? "diario" : "semanal"} · {it.recurrence.time}
                            </span>
                          )}
                        </div>
                      </button>
                      <div className="flex flex-col gap-1">
                        {it.kind === "action" && (
                          completed ? (
                            <button onClick={() => reopenAction(it.id)} className="rounded-md px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground" title="Reabrir">↺</button>
                          ) : (
                            <button onClick={() => completeAction(it.id)} className="rounded-md px-1.5 py-0.5 text-xs text-primary hover:bg-primary/10" title="Completar">✓</button>
                          )
                        )}
                        <button onClick={() => deleteItem(it.id)} className="rounded-md px-1.5 py-0.5 text-xs text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100">
                          ✕
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
              {list.length === 0 && <li className="text-sm text-muted-foreground">Sin elementos.</li>}
            </ul>
          </div>
        ))}
        {grouped.length === 0 && (
          <div className="surface col-span-full p-8 text-center text-sm text-muted-foreground">
            Nada por aquí. Crea un elemento desde el botón "+ Nuevo".
          </div>
        )}
      </div>

      {open && editing && (
        <TaskForm kind={editing.kind} initial={editing} onClose={() => { setOpen(false); setEditing(null); }} />
      )}
    </Shell>
  );
}