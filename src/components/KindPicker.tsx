import type { Kind } from "@/store/tasks";

interface Props {
  onPick: (k: Kind) => void;
  onClose: () => void;
}

const OPTIONS: Array<{ kind: Kind; label: string; hint: string; icon: string }> = [
  { kind: "action", label: "Acción", hint: "Tarea única priorizable", icon: "◆" },
  { kind: "commitment", label: "Compromiso", hint: "Evento con fecha y hora", icon: "◑" },
  { kind: "system", label: "Sistema", hint: "Actividad recurrente / hábito", icon: "◎" },
];

export function KindPicker({ onPick, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="glass w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">¿Qué querés crear?</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-foreground/5">✕</button>
        </div>
        <div className="space-y-2">
          {OPTIONS.map((o) => (
            <button
              key={o.kind}
              onClick={() => onPick(o.kind)}
              className="group flex w-full items-center gap-4 rounded-2xl border border-border/60 bg-background/30 p-4 text-left transition-all hover:bg-background/50 hover:border-primary/40"
            >
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-primary/30 to-accent/30 text-lg text-foreground">
                {o.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{o.label}</div>
                <div className="text-xs text-muted-foreground">{o.hint}</div>
              </div>
              <span className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">→</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}