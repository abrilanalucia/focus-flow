import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useTaskStore, selectActions, priorityScore, quadrantOf } from "@/store/tasks";
import { KindPicker } from "@/components/KindPicker";
import { TaskForm } from "@/components/TaskForm";
import type { Kind } from "@/store/tasks";
import { playBell } from "@/lib/bell";
import { supabase } from "@/integrations/supabase/client";

async function handleSignOut() {
  await supabase.auth.signOut();
  window.location.href = "/auth";
}

const nav = [
  { to: "/", label: "Matriz" },
  { to: "/calendar", label: "Calendario" },
  { to: "/clusters", label: "Clusters" },
  { to: "/history", label: "Historial" },
];

export function Shell({ children }: { children: ReactNode }) {
  const theme = useTaskStore((s) => s.theme);
  const setTheme = useTaskStore((s) => s.setTheme);
  const focusMode = useTaskStore((s) => s.focusMode);
  const toggleFocus = useTaskStore((s) => s.toggleFocus);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = useTaskStore((s) => s.items);
  const completeAction = useTaskStore((s) => s.completeAction);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formKind, setFormKind] = useState<Kind | null>(null);

  useEffect(() => {
    document.documentElement.classList.remove("warm", "cold");
    document.documentElement.classList.add(theme);
  }, [theme]);

  if (focusMode) {
    const focusActions = selectActions(items)
      .filter((a) => a.status === "pending")
      .filter((a) => {
        const q = quadrantOf(a);
        return q === "critical" || q === "operational";
      })
      .sort((a, b) => priorityScore(b) - priorityScore(a));

    return (
      <div className="min-h-screen">
        <button
          onClick={toggleFocus}
          className="fixed right-6 top-6 z-50 rounded-full bg-accent/90 px-4 py-2 text-xs font-medium text-accent-foreground shadow-xl backdrop-blur transition-transform hover:scale-105"
          title="Salir de modo enfoque"
        >
          ✕ Salir de enfoque
        </button>
        <main className="mx-auto max-w-2xl px-6 py-24">
          <div className="mb-10 text-center">
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Modo Enfoque</div>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">Sólo lo esencial</h1>
            <p className="mt-2 text-sm text-muted-foreground">Acciones críticas y operativas — en orden de prioridad.</p>
          </div>
          <ul className="space-y-3">
            {focusActions.map((a) => (
              <li
                key={a.id}
                className="group flex items-center gap-4 rounded-2xl border border-border/60 bg-card/40 p-5 backdrop-blur-md transition-all hover:border-primary/40"
              >
                <button
                  onClick={() => { playBell(); completeAction(a.id); }}
                  className="grid h-9 w-9 flex-none place-items-center rounded-full border-2 border-primary/40 text-primary transition-all hover:bg-primary/20"
                  title="Marcar completada"
                >
                  ✓
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-medium">{a.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {a.category} · score {priorityScore(a).toFixed(1)}
                  </div>
                </div>
              </li>
            ))}
            {focusActions.length === 0 && (
              <li className="rounded-2xl border border-border/60 bg-card/30 p-8 text-center text-sm text-muted-foreground">
                No hay acciones críticas ni operativas ahora mismo.
              </li>
            )}
          </ul>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 px-6 py-4">
        <div className="glass mx-auto flex max-w-7xl items-center justify-between rounded-2xl px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground font-bold shadow-lg">
              ◆
            </div>
            <div className="font-semibold tracking-tight">FlowMatrix</div>
          </div>
          <nav className="hidden gap-1 md:flex">
            {nav.map((n) => {
              const active = pathname === n.to;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`rounded-xl px-4 py-2 text-sm font-medium transition-all duration-300 ${
                    active
                      ? "bg-primary/15 text-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                  }`}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPickerOpen(true)}
              className="rounded-xl bg-gradient-to-r from-primary to-accent px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-lg shadow-primary/20"
            >
              + Nuevo
            </button>
            <button
              onClick={toggleFocus}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                focusMode ? "bg-accent text-accent-foreground" : "bg-foreground/5 text-muted-foreground hover:text-foreground"
              }`}
            >
              {focusMode ? "● Enfoque" : "Enfoque"}
            </button>
            <button
              onClick={() => setTheme(theme === "cold" ? "warm" : "cold")}
              className="rounded-xl bg-foreground/5 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:text-foreground"
              title="Cambiar tema"
            >
              {theme === "cold" ? "❄ Frío" : "✦ Cálido"}
            </button>
            <button
              onClick={handleSignOut}
              className="rounded-xl bg-foreground/5 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:text-foreground"
              title="Cerrar sesión"
            >
              ⎋
            </button>
          </div>
        </div>
        <nav className="mx-auto mt-3 flex max-w-7xl gap-1 md:hidden">
          {nav.map((n) => {
            const active = pathname === n.to;
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex-1 rounded-xl px-3 py-2 text-center text-sm ${
                  active ? "bg-primary/20" : "bg-foreground/5"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-6 pb-16">{children}</main>

      {pickerOpen && (
        <KindPicker
          onClose={() => setPickerOpen(false)}
          onPick={(k) => { setPickerOpen(false); setFormKind(k); }}
        />
      )}
      {formKind && <TaskForm kind={formKind} onClose={() => setFormKind(null)} />}
    </div>
  );
}