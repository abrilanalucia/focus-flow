import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { PageHeader } from "@/routes/_authenticated/index";
import { useTaskStore, selectActions } from "@/store/tasks";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Historial — FlowMatrix" },
      { name: "description", content: "Acciones completadas." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const items = useTaskStore((s) => s.items);
  const reopenAction = useTaskStore((s) => s.reopenAction);
  const done = selectActions(items)
    .filter((a) => a.status === "completed")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));

  return (
    <Shell>
      <PageHeader title="Historial" subtitle="Acciones completadas recientemente." />
      <ul className="space-y-2">
        {done.map((a) => (
          <li key={a.id} className="surface flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium line-through opacity-70">{a.title}</div>
              <div className="text-xs text-muted-foreground">
                {a.category}
                {a.completedAt && ` · ${new Date(a.completedAt).toLocaleString("es")}`}
              </div>
            </div>
            <button
              onClick={() => reopenAction(a.id)}
              className="rounded-lg bg-foreground/5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Reabrir
            </button>
          </li>
        ))}
        {done.length === 0 && (
          <li className="surface p-8 text-center text-sm text-muted-foreground">Aún no hay acciones completadas.</li>
        )}
      </ul>
    </Shell>
  );
}