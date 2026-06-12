import { useState } from "react";
import { useTaskStore, type Task } from "@/store/tasks";

interface Props {
  initial?: Task;
  onClose: () => void;
}

export function TaskForm({ initial, onClose }: Props) {
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Trabajo");
  const [impact, setImpact] = useState(initial?.impact ?? 5);
  const [urgency, setUrgency] = useState(initial?.urgency ?? 5);
  const [duration, setDuration] = useState(initial?.duration ?? 30);
  const [deadline, setDeadline] = useState(initial?.deadline ? initial.deadline.slice(0, 16) : "");
  const [energy, setEnergy] = useState<Task["energy"]>(initial?.energy ?? "alta");
  const [type, setType] = useState<Task["type"]>(initial?.type ?? "flexible");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      category,
      impact,
      urgency,
      duration,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      energy,
      type,
    };
    if (initial) updateTask(initial.id, payload);
    else addTask(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="glass w-full max-w-lg rounded-3xl p-6"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            {initial ? "Editar tarea" : "Nueva tarea"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-foreground/5">✕</button>
        </div>
        <div className="space-y-4">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="¿Qué necesitas hacer?"
            className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-base outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría">
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
              />
            </Field>
            <Field label="Duración (min)">
              <input
                type="number"
                min={5}
                step={5}
                value={duration}
                onChange={(e) => setDuration(+e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
              />
            </Field>
          </div>
          <Field label={`Impacto: ${impact}`}>
            <input type="range" min={1} max={10} value={impact} onChange={(e) => setImpact(+e.target.value)} className="w-full accent-[var(--color-primary)]" />
          </Field>
          <Field label={`Urgencia: ${urgency}`}>
            <input type="range" min={1} max={10} value={urgency} onChange={(e) => setUrgency(+e.target.value)} className="w-full accent-[var(--color-accent)]" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Deadline">
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none"
              />
            </Field>
            <Field label="Energía">
              <div className="flex gap-1">
                {(["alta", "baja"] as const).map((v) => (
                  <button
                    type="button"
                    key={v}
                    onClick={() => setEnergy(v)}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm capitalize transition-all ${
                      energy === v ? "bg-primary/20 text-foreground" : "bg-foreground/5 text-muted-foreground"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <Field label="Tipo">
            <div className="flex gap-1">
              {(["flexible", "fixed"] as const).map((v) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => setType(v)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm capitalize transition-all ${
                    type === v ? "bg-accent/20 text-foreground" : "bg-foreground/5 text-muted-foreground"
                  }`}
                >
                  {v === "flexible" ? "Flexible (auto)" : "Fijo (manual)"}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-muted-foreground hover:bg-foreground/5">
            Cancelar
          </button>
          <button type="submit" className="rounded-xl bg-gradient-to-r from-primary to-accent px-5 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 transition-transform hover:scale-[1.02]">
            {initial ? "Guardar" : "Crear tarea"}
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