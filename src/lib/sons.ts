/** Browser-only effects: call from user event handlers, never during render. */
const STORAGE_KEY = 'tesouro-dobrado:som';
const COOLDOWN_MS = 90;
let enabled = true;
let unlocked = false;
let context: AudioContext | undefined;
let master: GainNode | undefined;
let resumePending: Promise<void> | undefined;
let generation = 0;
const lastPlayed = new Map<string, number>();
const active = new Set<AudioScheduledSourceNode>();

export function carregarPreferenciaSom(): boolean {
  try { enabled = window.localStorage.getItem(STORAGE_KEY) !== 'off'; } catch { /* Storage may be blocked. */ }
  return enabled;
}
export function definirSomLigado(value: boolean): void {
  enabled = value;
  if (!value) {
    generation++;
    lastPlayed.clear();
    if (master && context) { master.gain.cancelScheduledValues(context.currentTime); master.gain.setValueAtTime(0, context.currentTime); }
    for (const source of active) { try { source.stop(); } catch { /* Already ended. */ } }
    active.clear();
  } else if (master && context) { master.gain.setValueAtTime(0.16, context.currentTime); }
  try { window.localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off'); } catch { /* Keep working without persistence. */ }
}
/** Invoke synchronously inside a click/touch/keyboard handler to unlock audio. */
export function iniciarAudio(): void {
  if (typeof window === 'undefined') return;
  unlocked = true;
  if (!enabled) return;
  try {
    if (!context || context.state === 'closed') {
      const AudioConstructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioConstructor) return;
      context = new AudioConstructor();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    }
    if (context.state === 'suspended' && !resumePending) {
      resumePending = context.resume().catch(() => {}).finally(() => { resumePending = undefined; });
    }
  } catch { /* Unsupported audio must never interrupt the game. */ }
}
function play(key: string, build: (ctx: AudioContext, output: GainNode, start: number) => void): void {
  if (!enabled || !unlocked) return;
  iniciarAudio();
  const ctx = context;
  const output = master;
  if (!ctx || !output) return;
  const now = performance.now();
  const last = lastPlayed.get(key);
  if (last !== undefined && now - last < COOLDOWN_MS) return;
  // Bound simultaneous sound groups, including scheduled notes.
  if (active.size >= 14) return;
  lastPlayed.set(key, now);
  const version = generation;
  const run = () => {
    if (!enabled || version !== generation || ctx.state !== 'running' || active.size >= 14) return;
    try { build(ctx, output, ctx.currentTime + 0.005); } catch { /* Fail silently on unavailable devices. */ }
  };
  if (resumePending) { void resumePending.then(run); } else { run(); }
}
function track(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
  active.add(source);
  source.onended = () => { active.delete(source); source.disconnect(); for (const node of nodes) node.disconnect(); };
}
function tone(ctx: AudioContext, output: GainNode, start: number, frequency: number, duration: number, volume = 0.3, type: OscillatorType = 'sine', endFrequency?: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== undefined) osc.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain); gain.connect(output); track(osc, [gain]);
  osc.start(start); osc.stop(start + duration + 0.005);
}
function noise(ctx: AudioContext, output: GainNode, start: number, duration: number, frequency: number, volume: number): void {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource(); source.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = 0.8;
  const gain = ctx.createGain(); gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter); filter.connect(gain); gain.connect(output); track(source, [filter, gain]);
  source.start(start); source.stop(start + duration);
}
export function somClique(): void { play('click', (ctx, output, t) => tone(ctx, output, t, 440, 0.1, 0.22, 'triangle', 210)); }
export function somAcerto(streak = 1): void {
  play('correct', (ctx, output, t) => {
    const pitch = 2 ** (Math.min(12, Math.max(0, streak - 1)) / 24);
    [659.25, 830.61, 987.77].forEach((f, i) => tone(ctx, output, t + 0.045 + i * 0.09, f * pitch, 0.16, 0.25));
  });
}
export function somGuardar(): void {
  play('bank', (ctx, output, t) => {
    [1046.5, 1318.5, 1568].forEach((f, i) => tone(ctx, output, t + 0.04 + i * 0.075, f, 0.16, 0.2));
    tone(ctx, output, t + 0.31, 190, 0.12, 0.3, 'triangle', 85);
    noise(ctx, output, t + 0.31, 0.1, 650, 0.12);
  });
}
export function somErro(): void { play('error', (ctx, output, t) => tone(ctx, output, t + 0.03, 210, 0.3, 0.32, 'sine', 85)); }
export function somPerderVida(): void {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  play('life', (ctx, output, t) => tone(ctx, output, t + 0.04, 100, 0.1, 0.35, 'triangle', 45));
}
export function somVitoria(): void {
  play('victory', (ctx, output, t) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => tone(ctx, output, t + 0.07 + i * 0.13, f, 0.2, 0.25, 'triangle'));
    [1568, 2093].forEach((f, i) => tone(ctx, output, t + 0.65 + i * 0.09, f, 0.16, 0.14));
  });
}
export function somDerrota(): void { play('defeat', (ctx, output, t) => [392, 329.63, 261.63].forEach((f, i) => tone(ctx, output, t + 0.12 + i * 0.23, f, 0.28, 0.25))); }
export function somPergaminho(): void { play('parchment', (ctx, output, t) => noise(ctx, output, t, 0.16, 1700, 0.18)); }
