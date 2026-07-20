import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { PageHeader } from "@/routes/_authenticated/index";
import { TaskForm } from "@/components/TaskForm";
import {
  useTaskStore, selectCommitments, selectSystems,
  systemAppliesOn, systemDateTime, dayKey,
  type Commitment, type System, type Item,
} from "@/store/tasks";
import { playChirp } from "@/lib/bell";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "Calendario — FlowMatrix" },
      { name: "description", content: "Compromisos y sistemas recurrentes en vista semanal." },
    ],
  }),
  component: CalendarPage,
});

const DAY_START = 6;
const DAY_END = 23;
const SLOT_H = 44; // px por hora

function startOfWeek(d: Date) {
  const x = new Date(d);
  const day = x.getDay() === 0 ? 6 : x.getDay() - 1;
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

type Block = {
  id: string;
  source: Item;
  kind: "commitment" | "system";
  title: string;
  category: string;
  start: Date;
  duration: number;
  systemDateKey?: string;
  isHabit?: boolean;
  completed?: boolean;
};

function layoutColumns(blocks: Block[]): Array<Block & { col: number; cols: number }> {
  // Sort by start time
  const sorted = [...blocks].sort((a, b) => a.start.getTime() - b.start.getTime());
  // Greedy grouping into clusters that overlap
  type Grp = { items: Block[]; endMax: number };
  const groups: Grp[] = [];
  sorted.forEach((b) => {
    const bEnd = b.start.getTime() + b.duration * 60000;
    const last = groups[groups.length - 1];
    if (last && b.start.getTime() < last.endMax) {
      last.items.push(b);
      last.endMax = Math.max(last.endMax, bEnd);
    } else {
      groups.push({ items: [b], endMax: bEnd });
    }
  });
  const out: Array<Block & { col: number; cols: number }> = [];
  groups.forEach((g) => {
    // Assign columns within group
    const cols: Block[][] = [];
    g.items.forEach((b) => {
      const bEnd = b.start.getTime() + b.duration * 60000;
      let placed = false;
      for (let i = 0; i < cols.length; i++) {
        const col = cols[i];
        const lastInCol = col[col.length - 1];
        const lastEnd = lastInCol.start.getTime() + lastInCol.duration * 60000;
        if (lastEnd <= b.start.getTime()) {
          col.push(b);
          out.push({ ...b, col: i, cols: 0 });
          placed = true;
          break;
        }
      }
      if (!placed) {
        cols.push([b]);
        out.push({ ...b, col: cols.length - 1, cols: 0 });
      }
    });
    const totalCols = cols.length;
    // Backfill cols count for items in this group
    g.items.forEach((b) => {
      const idx = out.findIndex((x) => x.id === b.id);
      if (idx >= 0) out[idx].cols = totalCols;
    });
  });
  return out;
}

function CalendarPage() {
  const items = useTaskStore((s) => s.items);
  const toggleSystemDone = useTaskStore((s) => s.toggleSystemDone);
  const [editing, setEditing] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));

  const days = useMemo(() => Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  }), [weekStart]);

  const commitments = selectCommitments(items);
  const systems = selectSystems(items);

  const fmtDate = (d: Date) => d.toLocaleDateString("es", { weekday: "short", day: "numeric" });

  return (
    <Shell>
      <PageHeader
        title="Calendario"
        subtitle="Compromisos y sistemas recurrentes. Los hábitos se desvanecen al cumplirse."
        action={
          <div className="flex gap-2">
            <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">←</button>
            <button onClick={() => setWeekStart(startOfWeek(new Date()))} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">Hoy</button>
            <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }} className="rounded-xl bg-foreground/5 px-3 py-2 text-sm">→</button>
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
            const dk = dayKey(day);
            // Compromisos del día
            const dayBlocks: Block[] = [];
            commitments.forEach((c: Commitment) => {
              const start = new Date(c.startAt);
              if (start.toDateString() === day.toDateString()) {
                dayBlocks.push({
                  id: `c-${c.id}`, source: c, kind: "commitment",
                  title: c.title, category: c.category,
                  start, duration: c.duration,
                });
              }
            });
            // Sistemas expandidos
            systems.forEach((s: System) => {
              if (!systemAppliesOn(s, day)) return;
              const start = systemDateTime(s, day);
              const done = !!s.completions[dk];
              // Hábitos cumplidos desaparecen; horarios fijos siempre visibles
              if (s.trackHistory && done) return;
              dayBlocks.push({
                id: `s-${s.id}-${dk}`, source: s, kind: "system",
                title: s.title, category: s.category,
                start, duration: s.duration,
                systemDateKey: dk, isHabit: s.trackHistory, completed: done,
              });
            });

            const laid = layoutColumns(dayBlocks);

            return (
              <div
                key={di}
                className="relative border-l border-border/40"
                style={{ height: SLOT_H * (DAY_END - DAY_START) }}
              >
                {Array.from({ length: DAY_END - DAY_START }).map((_, h) => (
                  <div key={h} style={{ height: SLOT_H }} className="border-b border-border/30" />
                ))}
                {laid.map((b) => {
                  const d = b.start;
                  const top = ((d.getHours() + d.getMinutes() / 60) - DAY_START) * SLOT_H;
                  const h = (b.duration / 60) * SLOT_H;
                  const widthPct = 100 / Math.max(b.cols, 1);
                  const leftPct = widthPct * b.col;
                  const isSystemHabit = b.kind === "system" && b.isHabit;
                  return (
                    <div
                      key={b.id}
                      onClick={() => {
                        if (isSystemHabit && b.systemDateKey) {
                          playChirp();
                          toggleSystemDone(b.source.id, b.systemDateKey);
                        } else {
                          setEditing(b.source);
                          setOpen(true);
                        }
                      }}
                      className={`absolute cursor-pointer overflow-hidden rounded-lg px-2 py-1 text-xs shadow-md transition-all hover:scale-[1.02] hover:z-10 ${
                        b.kind === "commitment"
                          ? "bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground"
                          : isSystemHabit
                            ? "bg-gradient-to-br from-accent/60 to-accent/30 text-accent-foreground ring-1 ring-accent/40"
                            : "bg-gradient-to-br from-foreground/25 to-foreground/10 text-foreground ring-1 ring-border/60"
                      }`}
                      style={{
                        top,
                        height: Math.max(h, 22),
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                      }}
                      title={isSystemHabit ? "Click para marcar cumplida" : "Click para editar"}
                    >
                      <div className="truncate font-medium">{b.title}</div>
                      <div className="truncate text-[10px] opacity-80">
                        {b.duration}min · {b.category}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Los hábitos cumplidos se desvanecen para dejar solo lo pendiente. Navegá hacia atrás para ver qué no se completó cada día.
      </p>

      {open && editing && (
        <TaskForm kind={editing.kind} initial={editing} onClose={() => { setOpen(false); setEditing(null); }} />
      )}
    </Shell>
  );
}