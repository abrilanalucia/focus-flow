let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

/** Amable campana de dopamina (sin assets, WebAudio). */
export function playBell(volume = 0.18) {
  const ac = getCtx();
  if (!ac) return;
  if (ac.state === "suspended") ac.resume().catch(() => {});
  const now = ac.currentTime;

  const master = ac.createGain();
  master.gain.value = volume;
  master.connect(ac.destination);

  // Fundamental + quinta perfecta para un tono cálido
  const tones = [880, 1320];
  tones.forEach((freq, i) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = now + i * 0.02;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(1, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + 1.2);
  });
}

/** Micro-chirp para hábito cumplido (más suave que la campana). */
export function playChirp(volume = 0.12) {
  const ac = getCtx();
  if (!ac) return;
  if (ac.state === "suspended") ac.resume().catch(() => {});
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(990, now + 0.18);
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(volume, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  osc.connect(g).connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.4);
}