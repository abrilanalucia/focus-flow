import { useMemo, useState } from "react";
import { useTaskStore, type Item, type Kind, type Action, type Commitment, type System } from "@/store/tasks";

interface Props {
  kind: Kind;
  initial?: Item;
  onClose: () => void;
}

const KIND_LABEL: Record<Kind, string> = {
  action: "Acción",
  commitment: "Compromiso",
  system: "Sistema",
};

const KIND_HINT: Record<Kind, string> = {
  action: "Tarea única con impacto y urgencia. Va a la Matriz.",
  commitment: "Evento con fecha y hora. Va al Calendario.",
  system: "Actividad recurrente. Va al Calendario y a Rutinas de Hoy.",
};

function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TaskForm({ kind, initial, onClose }: Props) {
  const addItem = useTaskStore((s) => s.addItem);
  const updateItem = useTaskStore((s) => s.updateItem);
  const categories = useTaskStore((s) => s.categories);

  const effectiveKind: Kind = initial?.kind ?? kind;

  // Comunes
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState(initial?.category ?? categories[0]?.name ?? "");

  // Acción
  const asAction = initial?.kind === "action" ? (initial as Action) : undefined;
  const [impact, setImpact] = useState(asAction?.impact ?? 5);
  const [urgency, setUrgency] = useState(asAction?.urgency ?? 5);
  const [complexity, setComplexity] = useState(asAction?.complexity ?? 5);
  const [duration, setDuration] = useState(
    (initial?.kind === "action" || initial?.kind === "commitment" || initial?.kind === "system")
      ? (initial as Action | Commitment | System).duration
      : effectiveKind === "system" ? 15 : 30,
  );
  const [deadline, setDeadline] = useState(toLocalInput(asAction?.deadline ?? null));

  // Compromiso
  const asCommit = initial?.kind === "commitment" ? (initial as Commitment) : undefined;
  const [startAt, setStartAt] = useState(toLocalInput(asCommit?.startAt) || toLocalInput(new Date().toISOString()));

  // Sistema
  const asSystem = initial?.kind === "system" ? (initial as System) : undefined;
  const [recType, setRecType] = useState<"daily" | "weekly">(asSystem?.recurrence.type ?? "daily");
  const [recDays, setRecDays] = useState<number[]>(asSystem?.recurrence.days ?? [1, 2, 3, 4, 5]);
  const [recTime, setRecTime] = useState(asSystem?.recurrence.time ?? "07:00");
  const [trackHistory, setTrackHistory] = useState(asSystem?.trackHistory ?? true);

  const categoryOptions = useMemo(() => Array.from(new Set(categories.map((c) => c.name))), [categories]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cat = category.trim() || "General";

    if (effectiveKind === "action") {
      const payload: Omit<Action, "id" | "createdAt"> = {
        kind: "action",
        title: title.trim(),
        category: cat,
        impact, urgency, complexity, duration,
        deadline: deadline ? new Date(deadline).toISOString() : null,
        status: asAction?.status ?? "pending",
      };
      if (initial) updateItem(initial.id, payload);
      else addItem(payload);
    } else if (effectiveKind === "commitment") {
      const payload: Omit<Commitment, "id" | "createdAt"> = {
        kind: "commitment",
        title: title.trim(),
        category: cat,
        startAt: new Date(startAt).toISOString(),
        duration,
      };
      if (initial) updateItem(initial.id, payload);
      else addItem(payload);
    } else {
      // system — al editar, la nueva regla aplica desde hoy
      const startDate = initial
        ? new Date(new Date().setHours(0, 0, 0, 0)).toISOString()
        : new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
      const payload: Omit<System, "id" | "createdAt"> = {
        kind: "system",
        title: title.trim(),
        category: cat,
        duration,
        recurrence: { type: recType, time: recTime, days: recType === "weekly" ? recDays : undefined },
        startDate,
        trackHistory,
        completions: asSystem?.completions ?? {},
      };
      if (initial) updateItem(initial.id, payload);
      else addItem(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="glass w-full max-w-lg rounded-3xl p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{KIND_LABEL[effectiveKind]}</div>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight">
              {initial ? "Editar" : "Nuevo"} · {KIND_LABEL[effectiveKind]}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{KIND_HINT[effectiveKind]}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-foreground/5">✕</button>
        </div>

        <div className="space-y-4">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              effectiveKind === "action" ? "¿Qué necesitas hacer?"
              : effectiveKind === "commitment" ? "¿Qué evento vas a agendar?"
              : "¿Qué actividad se repite?"
            }
            className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-base outline-none focus:ring-2 focus:ring-primary/40"
          />

          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría">
              <CategoryPicker value={category} onChange={setCategory} options={categoryOptions} />
            </Field>
            <Field label="Duración (min)">
              <input
                type="number" min={5} step={5} value={duration}
                onChange={(e) => setDuration(+e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
              />
            </Field>
          </div>

          {effectiveKind === "action" && (
            <>
              <Field label={`Impacto: ${impact}`}>
                <input type="range" min={1} max={10} value={impact} onChange={(e) => setImpact(+e.target.value)} className="w-full accent-[var(--color-primary)]" />
              </Field>
              <Field label={`Urgencia (subjetiva): ${urgency}`}>
                <input type="range" min={1} max={10} value={urgency} onChange={(e) => setUrgency(+e.target.value)} className="w-full accent-[var(--color-accent)]" />
              </Field>
              <Field label={`Complejidad: ${complexity}`}>
                <input type="range" min={1} max={10} value={complexity} onChange={(e) => setComplexity(+e.target.value)} className="w-full accent-[var(--color-primary)]" />
              </Field>
              <Field label="Deadline (opcional — prioridad objetiva)">
                <input
                  type="datetime-local" value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
                />
              </Field>
            </>
          )}

          {effectiveKind === "commitment" && (
            <Field label="Fecha y hora">
              <input
                type="datetime-local" value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
              />
            </Field>
          )}

          {effectiveKind === "system" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Frecuencia">
                  <div className="flex gap-1">
                    {(["daily", "weekly"] as const).map((v) => (
                      <button
                        type="button" key={v} onClick={() => setRecType(v)}
                        className={`flex-1 rounded-lg px-3 py-2 text-sm transition-all ${
                          recType === v ? "bg-primary/20 text-foreground" : "bg-foreground/5 text-muted-foreground"
                        }`}
                      >
                        {v === "daily" ? "Diaria" : "Semanal"}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Hora">
                  <input
                    type="time" value={recTime}
                    onChange={(e) => setRecTime(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
                  />
                </Field>
              </div>

              {recType === "weekly" && (
                <Field label="Días de la semana">
                  <div className="flex gap-1">
                    {["D", "L", "M", "M", "J", "V", "S"].map((lbl, idx) => {
                      const active = recDays.includes(idx);
                      return (
                        <button
                          type="button" key={idx}
                          onClick={() =>
                            setRecDays(active ? recDays.filter((d) => d !== idx) : [...recDays, idx].sort())
                          }
                          className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium transition-all ${
                            active ? "bg-accent/25 text-foreground" : "bg-foreground/5 text-muted-foreground"
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </Field>
              )}

              <Field label="Tipo de sistema">
                <div className="flex gap-1">
                  <button
                    type="button" onClick={() => setTrackHistory(true)}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs transition-all ${
                      trackHistory ? "bg-accent/25 text-foreground" : "bg-foreground/5 text-muted-foreground"
                    }`}
                  >
                    Hábito (registrar cumplimiento)
                  </button>
                  <button
                    type="button" onClick={() => setTrackHistory(false)}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs transition-all ${
                      !trackHistory ? "bg-accent/25 text-foreground" : "bg-foreground/5 text-muted-foreground"
                    }`}
                  >
                    Horario fijo
                  </button>
                </div>
              </Field>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-muted-foreground hover:bg-foreground/5">
            Cancelar
          </button>
          <button type="submit" className="rounded-xl bg-gradient-to-r from-primary to-accent px-5 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 transition-transform hover:scale-[1.02]">
            {initial ? "Guardar" : "Crear"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      {children}
    </label>
  );
}

function CategoryPicker({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  const [focused, setFocused] = useState(false);
  const filtered = options.filter((o) => o.toLowerCase().includes(value.toLowerCase()) && o !== value);
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 120)}
        placeholder="Escribe o elige…"
        className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
      />
      {focused && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-40 overflow-auto rounded-lg border border-border bg-popover/95 py-1 shadow-xl">
          {filtered.map((o) => (
            <button
              type="button" key={o}
              onMouseDown={(e) => { e.preventDefault(); onChange(o); }}
              className="block w-full px-3 py-1.5 text-left text-sm hover:bg-foreground/5"
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}