/** Sons e música sintetizados no navegador (Web Audio). Chame sempre dentro de eventos do usuário. */
const SFX_KEY = 'tesouro-dobrado:som';
const MUSIC_KEY = 'tesouro-dobrado:musica';
const COOLDOWN_MS = 70;
const MAX_ACTIVE = 48;

let sfxOn = true;
let musicWanted = true;
let unlocked = false;
let context: AudioContext | undefined;
let master: GainNode | undefined;
let generation = 0;
let noiseBuf: AudioBuffer | undefined;
const lastPlayed = new Map<string, number>();
const active = new Set<AudioScheduledSourceNode>();

/* ---------------- preferências ---------------- */
export function carregarPreferenciaSom(): boolean {
  try { sfxOn = window.localStorage.getItem(SFX_KEY) !== 'off'; } catch { /* Storage bloqueado. */ }
  return sfxOn;
}
export function carregarPreferenciaMusica(): boolean {
  try { musicWanted = window.localStorage.getItem(MUSIC_KEY) !== 'off'; } catch { /* Storage bloqueado. */ }
  return musicWanted;
}
export function definirSomLigado(value: boolean): void {
  sfxOn = value;
  try { window.localStorage.setItem(SFX_KEY, value ? 'on' : 'off'); } catch { /* Sem persistência. */ }
  if (!value) {
    generation++;
    lastPlayed.clear();
    for (const source of active) { try { source.stop(); } catch { /* Já terminou. */ } }
    active.clear();
  }
  if (master && context) master.gain.setValueAtTime(value ? 0.2 : 0, context.currentTime);
}
export function definirMusicaLigada(value: boolean): void {
  musicWanted = value;
  try { window.localStorage.setItem(MUSIC_KEY, value ? 'on' : 'off'); } catch { /* Sem persistência. */ }
  if (value) iniciarAudio(); else pararMusica();
}

/* ---------------- contexto de áudio ---------------- */
type AudioNavigator = Navigator & { audioSession?: { type: string } };
/** Chame em TODO toque/clique: cria o contexto, destrava o áudio no iPhone e (re)inicia a música. */
export function iniciarAudio(): void {
  if (typeof window === 'undefined') return;
  unlocked = true;
  try {
    // iPhone: faz o som tocar mesmo com o botão lateral no modo silencioso.
    const nav = navigator as AudioNavigator;
    if (nav.audioSession) nav.audioSession.type = 'playback';
    if (!context || context.state === 'closed') {
      const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = sfxOn ? 0.2 : 0;
      master.connect(context.destination);
      // Toque mudo: ajuda a liberar o áudio em versões antigas do iOS.
      const silent = context.createBufferSource();
      silent.buffer = context.createBuffer(1, 1, 22050);
      silent.connect(context.destination);
      silent.start(0);
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch { /* Áudio indisponível nunca pode travar o jogo. */ }
  iniciarMusica();
}

function play(key: string, build: (ctx: AudioContext, out: GainNode, t: number) => void): void {
  if (!sfxOn || !unlocked) return;
  iniciarAudio();
  const ctx = context;
  const out = master;
  if (!ctx || !out) return;
  const now = performance.now();
  const last = lastPlayed.get(key);
  if (last !== undefined && now - last < COOLDOWN_MS) return;
  if (active.size >= MAX_ACTIVE) return;
  lastPlayed.set(key, now);
  const version = generation;
  const run = () => {
    if (!sfxOn || version !== generation || ctx.state !== 'running') return;
    try { build(ctx, out, ctx.currentTime + 0.005); } catch { /* Falha silenciosa. */ }
  };
  if (ctx.state === 'running') run(); else void ctx.resume().then(run, () => {});
}

/* ---------------- blocos de som ---------------- */
function track(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
  active.add(source);
  source.onended = () => { active.delete(source); source.disconnect(); for (const n of nodes) n.disconnect(); };
}
function tone(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, vol = 0.3, type: OscillatorType = 'sine', endFreq?: number, lowpass?: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const nodes: AudioNode[] = [gain];
  if (lowpass) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass;
    osc.connect(f); f.connect(gain); nodes.push(f);
  } else osc.connect(gain);
  gain.connect(out);
  track(osc, nodes);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(ctx: AudioContext, out: AudioNode, t: number, dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  track(src, [f, g]);
  src.start(t, Math.random() * 0.8, dur + 0.02);
}

/* ---------------- efeitos ---------------- */
export function somClique(): void { play('click', (c, o, t) => { tone(c, o, t, 520, 0.07, 0.22, 'triangle', 260); noise(c, o, t, 0.04, 1800, 0.08); }); }
export function somInicio(): void {
  // Corneta de partida: "tu-tu-tuuu!"
  play('start', (c, o, t) => {
    [293.66, 293.66, 440].forEach((f, i) => tone(c, o, t + i * 0.13, f, i === 2 ? 0.4 : 0.11, 0.26, 'sawtooth', undefined, 1700));
    tone(c, o, t + 0.26, 587.33, 0.4, 0.14, 'triangle');
  });
}
export function somAcerto(streak = 1): void {
  // Moedas de ouro: sobe de tom a cada acerto seguido.
  play('correct', (c, o, t) => {
    const p = 2 ** (Math.min(12, Math.max(0, streak - 1)) / 18);
    [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => {
      tone(c, o, t + 0.03 + i * 0.07, f * p, 0.18, 0.22, 'triangle');
      tone(c, o, t + 0.03 + i * 0.07, f * p * 2, 0.1, 0.07, 'sine');
    });
    noise(c, o, t + 0.02, 0.12, 7000, 0.05, 'highpass');
  });
}
export function somGuardar(): void {
  // Moedas caindo no baú e tranca fechando.
  play('bank', (c, o, t) => {
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(c, o, t + 0.03 + i * 0.06, f, 0.14, 0.16, 'triangle'));
    tone(c, o, t + 0.32, 180, 0.12, 0.3, 'triangle', 80);
    noise(c, o, t + 0.32, 0.1, 700, 0.14);
  });
}
export function somErro(): void {
  // "Wah-wah" de trombone triste.
  play('error', (c, o, t) => {
    tone(c, o, t + 0.02, 233, 0.22, 0.28, 'sawtooth', 220, 900);
    tone(c, o, t + 0.26, 196, 0.42, 0.28, 'sawtooth', 150, 800);
  });
}
export function somPerderVida(): void {
  // Tiro de canhão.
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  play('life', (c, o, t) => {
    tone(c, o, t + 0.12, 110, 0.32, 0.4, 'sine', 32);
    noise(c, o, t + 0.12, 0.3, 380, 0.3, 'lowpass');
  });
}
export function somVitoria(): void {
  // Fanfarra pirata + chuva de moedas.
  play('victory', (c, o, t) => {
    const mel = [293.66, 349.23, 440, 587.33, 440, 587.33, 698.46, 880];
    mel.forEach((f, i) => tone(c, o, t + 0.05 + i * 0.12, f, i === 7 ? 0.7 : 0.14, 0.24, 'sawtooth', undefined, 2200));
    [1318.5, 1568, 1760, 2093, 2349, 2637].forEach((f, i) => tone(c, o, t + 0.95 + i * 0.07, f, 0.14, 0.13, 'triangle'));
    noise(c, o, t + 0.96, 0.5, 6500, 0.1, 'highpass');
  });
}
export function somDerrota(): void {
  play('defeat', (c, o, t) => [329.63, 293.66, 261.63, 196].forEach((f, i) => tone(c, o, t + 0.12 + i * 0.26, f, i === 3 ? 0.6 : 0.3, 0.26, 'sawtooth', undefined, 800)));
}
export function somPergaminho(): void { play('parchment', (c, o, t) => noise(c, o, t, 0.18, 1700, 0.2)); }
export function somTique(): void { play('tick', (c, o, t) => tone(c, o, t, 1180, 0.05, 0.16, 'triangle')); }
export function somTempoEsgotado(): void {
  play('timeout', (c, o, t) => {
    tone(c, o, t + 0.02, 330, 0.18, 0.28, 'triangle', 220);
    tone(c, o, t + 0.2, 220, 0.3, 0.3, 'sine', 110);
  });
}
export function somRanking(): void {
  play('ranking', (c, o, t) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, o, t + i * 0.09, f, 0.16, 0.2, 'triangle')));
}

/* ---------------- música: jig de marinheiro (ré dórico, 6/8) ---------------- */
const STEP = 0.19; // um colchete; 6 por compasso
type Acorde = 'Dm' | 'C' | 'G' | 'A';
const ACORDES: Record<Acorde, { baixo: [number, number]; notas: number[] }> = {
  Dm: { baixo: [50, 45], notas: [62, 65, 69] },
  C: { baixo: [48, 43], notas: [60, 64, 67] },
  G: { baixo: [43, 50], notas: [59, 62, 67] },
  A: { baixo: [45, 52], notas: [61, 64, 69] },
};
// [acorde, melodia de 6 colcheias (0 = pausa)]
const COMPASSOS: Array<[Acorde, number[]]> = [
  ['Dm', [74, 0, 77, 76, 0, 74]], ['Dm', [72, 0, 69, 74, 0, 0]],
  ['C', [72, 0, 76, 74, 0, 72]], ['C', [71, 0, 67, 72, 0, 0]],
  ['Dm', [74, 0, 77, 76, 0, 74]], ['Dm', [79, 0, 77, 76, 74, 72]],
  ['C', [72, 76, 79, 76, 72, 67]], ['Dm', [74, 0, 0, 69, 0, 0]],
  ['G', [79, 0, 74, 71, 0, 74]], ['G', [79, 0, 74, 71, 0, 0]],
  ['Dm', [77, 0, 74, 69, 0, 74]], ['Dm', [77, 0, 74, 69, 0, 0]],
  ['G', [79, 79, 0, 74, 71, 67]], ['C', [72, 0, 76, 79, 0, 76]],
  ['A', [76, 0, 73, 69, 0, 73]], ['Dm', [74, 0, 0, 0, 0, 0]],
];
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
let musicBus: GainNode | undefined;
let chordBus: BiquadFilterNode | undefined;
let musicTimer: ReturnType<typeof setInterval> | undefined;
let musicStep = 0;
let musicNext = 0;
let visibilityBound = false;

function nota(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, vol: number, type: OscillatorType): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(out);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  osc.start(t); osc.stop(t + dur + 0.02);
}
function ruido(ctx: AudioContext, out: AudioNode, t: number, dur: number, freq: number, vol: number, type: BiquadFilterType): void {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
  src.start(t, Math.random() * 0.8, dur + 0.02);
}
function bumbo(ctx: AudioContext, out: AudioNode, t: number, vol: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(44, t + 0.13);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  osc.connect(g); g.connect(out);
  osc.onended = () => { osc.disconnect(); g.disconnect(); };
  osc.start(t); osc.stop(t + 0.22);
}

function agendarMusica(): void {
  const ctx = context;
  const bus = musicBus;
  const chords = chordBus;
  if (!ctx || !bus || !chords) return;
  if (musicNext < ctx.currentTime) musicNext = ctx.currentTime + 0.05;
  while (musicNext < ctx.currentTime + 1.2) {
    const pos = musicStep % (COMPASSOS.length * 6);
    const compasso = COMPASSOS[Math.floor(pos / 6)];
    const st = pos % 6;
    const t = musicNext;
    if (compasso) {
      const [nome, melodia] = compasso;
      const ac = ACORDES[nome];
      if (st === 0) { bumbo(ctx, bus, t, 0.3); nota(ctx, bus, t, midi(ac.baixo[0]), STEP * 2.6, 0.13, 'triangle'); }
      if (st === 3) { ruido(ctx, bus, t, 0.12, 1900, 0.16, 'bandpass'); nota(ctx, bus, t, midi(ac.baixo[1]), STEP * 2.6, 0.11, 'triangle'); }
      if (st === 1 || st === 2 || st === 4 || st === 5) ac.notas.forEach(n => nota(ctx, chords, t, midi(n), STEP * 0.95, 0.026, 'sawtooth'));
      if (st === 2 || st === 5) ruido(ctx, bus, t, 0.04, 7500, 0.05, 'highpass');
      const m = melodia[st];
      if (m) {
        nota(ctx, bus, t, midi(m), STEP * 1.9, 0.07, 'triangle');
        nota(ctx, bus, t, midi(m) * 2, STEP * 1.2, 0.016, 'square');
      }
    }
    musicStep++;
    musicNext += STEP;
  }
}
function iniciarMusica(): void {
  if (!musicWanted || !unlocked || !context || context.state === 'closed' || musicTimer) return;
  if (!visibilityBound && typeof document !== 'undefined') {
    visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pararMusica(); else if (context && context.state !== 'running') void context.resume().catch(() => {}).finally(iniciarMusica); else iniciarMusica();
    });
  }
  if (typeof document !== 'undefined' && document.hidden) return;
  const bus = context.createGain();
  bus.gain.setValueAtTime(0.0001, context.currentTime);
  bus.gain.exponentialRampToValueAtTime(0.85, context.currentTime + 1);
  bus.connect(context.destination);
  const chords = context.createBiquadFilter(); // "acordeão": serra suavizada
  chords.type = 'lowpass'; chords.frequency.value = 1500; chords.Q.value = 0.7;
  chords.connect(bus);
  musicBus = bus; chordBus = chords;
  musicStep = 0;
  musicNext = context.currentTime + 0.15;
  agendarMusica();
  musicTimer = setInterval(agendarMusica, 250);
}
function pararMusica(): void {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = undefined; }
  const bus = musicBus; const chords = chordBus; const ctx = context;
  musicBus = undefined; chordBus = undefined;
  if (!bus || !ctx) return;
  try {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), ctx.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
  } catch { /* Já parou. */ }
  setTimeout(() => { try { chords?.disconnect(); bus.disconnect(); } catch { /* Já desconectado. */ } }, 1800);
}
