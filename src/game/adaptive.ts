export type ModeId = "kliwon" | "dalang" | "pusaka";

export interface AdaptiveSave {
  version: "wayang-adaptive-v1";
  aura: number;
  skill: number;
  sessions: number;
  wins: number;
  losses: number;
  mistakes: number;
  consecutiveLosses: number;
  consecutiveWins: number;
  best: Record<ModeId, number | null>;
  unlocked: number[];
  lastShift: "up" | "down" | "steady";
}

export interface RunStats {
  mode: ModeId;
  elapsed: number;
  scrolls: number;
  catches: number;
  nearMisses: number;
  freezeDiscipline: number;
  won: boolean;
}

const KEY = "wayang-adaptive-v1";

export function defaultSave(): AdaptiveSave {
  return {
    version: "wayang-adaptive-v1",
    aura: 2,
    skill: 38,
    sessions: 0,
    wins: 0,
    losses: 0,
    mistakes: 0,
    consecutiveLosses: 0,
    consecutiveWins: 0,
    best: { kliwon: null, dalang: null, pusaka: null },
    unlocked: [],
    lastShift: "steady",
  };
}

export function loadSave(): AdaptiveSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as AdaptiveSave;
    if (parsed.version !== "wayang-adaptive-v1") return defaultSave();
    return { ...defaultSave(), ...parsed, best: { ...defaultSave().best, ...parsed.best } };
  } catch {
    return defaultSave();
  }
}

export function storeSave(save: AdaptiveSave) {
  localStorage.setItem(KEY, JSON.stringify(save));
}

export interface Difficulty {
  aura: number;
  puppetCount: number;
  speed: number;
  cone: number;
  range: number;
  flank: number;
  flickerEvery: number;
  compass: number;
  distortion: number;
  label: string;
}

export function difficultyFor(aura: number, mode: ModeId): Difficulty {
  const a = Math.max(1, Math.min(5, aura));
  const t = (a - 1) / 4;
  let puppetCount = Math.round(3 + t * 4);
  let speed = 0.62 + t * 0.78;
  let cone = 0.66 - t * 0.26;
  let range = 9.2 - t * 1.6;
  let flank = 0.15 + t * 0.85;
  let flickerEvery = 11 - t * 5;
  let compass = 1.15 - t * 0.35;
  if (mode === "dalang") {
    puppetCount += 1;
    speed *= 1.22;
    cone *= 0.9;
    flank += 0.25;
    flickerEvery *= 0.82;
  } else if (mode === "pusaka") {
    puppetCount = Math.max(2, puppetCount - 1);
    speed *= 0.72;
    cone *= 1.18;
    range *= 1.12;
    flickerEvery *= 1.45;
    compass *= 1.25;
  }
  const labels = ["", "Aura Tenang", "Aura Malam", "Aura Pekat", "Aura Makin Pekat", "Aura Dalang"];
  return {
    aura: a,
    puppetCount,
    speed,
    cone,
    range,
    flank,
    flickerEvery,
    compass,
    distortion: t,
    label: a >= 4 ? "Aura Makin Pekat" : labels[a],
  };
}

export function applyRunResult(save: AdaptiveSave, run: RunStats): { save: AdaptiveSave; shift: "up" | "down" | "steady"; reason: string } {
  const next = { ...save, best: { ...save.best }, unlocked: [...save.unlocked] };
  next.sessions += 1;
  next.mistakes += run.catches;
  let shift: "up" | "down" | "steady" = "steady";
  let reason = "Aura tetap";

  const dominated = run.won && run.catches === 0 && run.freezeDiscipline >= 0.45 && run.elapsed < (run.mode === "pusaka" ? 220 : 160);
  const struggled = run.catches >= 2 || (!run.won && run.elapsed < 75) || (!run.won && run.scrolls <= 1);

  if (run.won) {
    next.wins += 1;
    next.consecutiveWins += 1;
    next.consecutiveLosses = 0;
    next.skill = Math.min(100, next.skill + 6 + run.freezeDiscipline * 6 - run.catches * 2);
    const prev = next.best[run.mode];
    if (prev == null || run.elapsed < prev) next.best[run.mode] = Math.round(run.elapsed);
  } else {
    next.losses += 1;
    next.consecutiveLosses += 1;
    next.consecutiveWins = 0;
    next.skill = Math.max(0, next.skill - 5 - run.catches);
  }

  if (struggled || next.consecutiveLosses >= 2) {
    next.aura = Math.max(1, next.aura - 1);
    shift = "down";
    reason = "Aura mereda agar langkahmu lebih lapang";
  } else if (dominated || (run.won && next.consecutiveWins >= 2 && run.catches <= 1)) {
    next.aura = Math.min(5, next.aura + 1);
    shift = "up";
    reason = "Aura Makin Pekat";
  }
  next.lastShift = shift;
  return { save: next, shift, reason };
}

export function unlockBook(save: AdaptiveSave, id: number): AdaptiveSave {
  if (save.unlocked.includes(id)) return save;
  return { ...save, unlocked: [...save.unlocked, id].sort((a, b) => a - b) };
}

export function pickBook(save: AdaptiveSave, consolation: boolean): number {
  const all = Array.from({ length: 18 }, (_, i) => i + 1);
  const locked = all.filter((id) => !save.unlocked.includes(id));
  const pool = locked.length ? locked : all;
  if (consolation) {
    const gentle = [1, 2, 4, 8, 16, 18].filter((id) => pool.includes(id));
    const use = gentle.length ? gentle : pool;
    return use[Math.floor(Math.random() * use.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
