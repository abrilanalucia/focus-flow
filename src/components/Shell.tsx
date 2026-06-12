import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useTaskStore } from "@/store/tasks";

const nav = [
  { to: "/", label: "Matriz" },
  { to: "/calendar", label: "Calendario" },
  { to: "/clusters", label: "Clusters" },
];

export function Shell({ children }: { children: ReactNode }) {
  const theme = useTaskStore((s) => s.theme);
  const setTheme = useTaskStore((s) => s.setTheme);
  const focusMode = useTaskStore((s) => s.focusMode);
  const toggleFocus = useTaskStore((s) => s.toggleFocus);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    document.documentElement.classList.remove("warm", "cold");
    document.documentElement.classList.add(theme);
  }, [theme]);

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
    </div>
  );
}