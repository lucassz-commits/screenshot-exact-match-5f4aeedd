/** Regras do Tesouro Dobrado: junte o máximo de moedas dentro do tempo escolhido. */
export type Difficulty = 'facil' | 'medio' | 'dificil';
export const DIFFICULTIES: ReadonlyArray<{ id: Difficulty; label: string; hint: string }> = [
  { id: 'facil', label: 'Fácil', hint: 'razões 2, 3 e 4' },
  { id: 'medio', label: 'Médio', hint: 'até razão 10 e negativas' },
  { id: 'dificil', label: 'Difícil', hint: 'negativas e frações' },
];
export const DURATIONS = [30, 60, 90] as const;
export type Duration = (typeof DURATIONS)[number];
export const DEFAULT_DIFFICULTY: Difficulty = 'facil';
export const DEFAULT_DURATION: Duration = 30;
/** Quem erra perde alguns segundos do relógio. */
export const PENALTY_SECONDS = 3;
/** O prêmio dobra a cada acerto seguido, até este teto. */
export const MAX_REWARD = 32;

export const diffLabel = (d: Difficulty): string => DIFFICULTIES.find(x => x.id === d)?.label ?? 'Fácil';
export const rewardFor = (streak: number): number => Math.min(2 ** streak, MAX_REWARD);

export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('pt-BR');
  for (let d = 2; d <= 9; d++) {
    const top = n * d;
    if (Math.abs(top - Math.round(top)) < 1e-9) return `${Math.round(top)}/${d}`;
  }
  return String(Math.round(n * 1000) / 1000);
}

/* ---------- Sessão (a partida) ---------- */
export type Session = { score: number; streak: number; bestStreak: number; correct: number; wrong: number };
export const initialSession: Session = { score: 0, streak: 0, bestStreak: 0, correct: 0, wrong: 0 };
export function answerSession(s: Session, ok: boolean): Session {
  if (!ok) return { ...s, streak: 0, wrong: s.wrong + 1 };
  const streak = s.streak + 1;
  return { score: s.score + rewardFor(s.streak), streak, bestStreak: Math.max(s.bestStreak, streak), correct: s.correct + 1, wrong: s.wrong };
}

/* ---------- Perguntas ---------- */
export type Kind = 'next' | 'hidden' | 'first' | 'ratio';
export type Question = { kind: Kind; terms: number[]; hidden: number | null; ratio: number; answer: number; options: number[]; signature: string };
type Level = { ratios: number[]; firsts: (ratio: number) => number[]; kinds: Kind[] };
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const exact = (n: number) => Math.round(n * 1e6) / 1e6;
const key = (n: number) => Math.round(n * 1e6);

const LEVELS: Record<Difficulty, Level> = {
  facil: { ratios: [2, 3, 4], firsts: () => range(1, 15), kinds: ['next', 'next', 'hidden', 'ratio'] },
  medio: { ratios: [2, 3, 4, 5, 6, 10, -2], firsts: () => range(1, 12), kinds: ['next', 'hidden', 'hidden', 'first', 'ratio'] },
  dificil: {
    ratios: [2, 3, 4, 5, -2, -3, -4, 1 / 2, 1 / 3, 1 / 4],
    firsts: q => (Math.abs(q) < 1 ? range(1, 6).map(k => k * Math.round(1 / q) ** 4) : range(1, 9)),
    kinds: ['next', 'hidden', 'hidden', 'first', 'ratio', 'ratio'],
  },
};
/** Quantas perguntas diferentes existem em cada dificuldade (sequência × tipo de pergunta). */
export const poolSize = (d: Difficulty): number => {
  const level = LEVELS[d];
  const sequences = level.ratios.reduce((sum, q) => sum + level.firsts(q).length, 0);
  const kinds = new Set(level.kinds);
  const variants = [...kinds].reduce((sum, k) => sum + (k === 'hidden' ? 3 : 1), 0);
  return sequences * variants;
};

export function generateQuestion(difficulty: Difficulty, random: () => number = Math.random, avoid: ReadonlySet<string> = new Set()): Question {
  let last: Question | undefined;
  for (let tries = 0; tries < 60; tries++) {
    last = buildQuestion(difficulty, random);
    if (!avoid.has(last.signature)) return last;
  }
  return last as Question;
}

function buildQuestion(difficulty: Difficulty, random: () => number): Question {
  const level = LEVELS[difficulty];
  const pick = <T,>(values: readonly T[]): T => { const v = values[Math.floor(random() * values.length)]; if (v === undefined) throw new Error('Empty choice'); return v; };
  const shuffle = <T,>(list: T[]): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const x = a[i] as T; a[i] = a[j] as T; a[j] = x; } return a; };
  const ratio = pick(level.ratios);
  const first = pick(level.firsts(ratio));
  const kind = pick(level.kinds);
  const terms = Array.from({ length: 5 }, (_, i) => exact(first * ratio ** i));
  const hidden = kind === 'ratio' ? null : kind === 'next' ? 4 : kind === 'first' ? 0 : pick([1, 2, 3]);
  const answer = hidden === null ? ratio : (terms[hidden] as number);
  const at = (i: number) => terms[i] as number;

  // Alternativas erradas: a primeira imita o erro de quem pensa em PA (somar em vez de multiplicar).
  const shown = hidden === null ? [] : terms.filter((_, i) => i !== hidden).map(key);
  let paTrap: number;
  let candidates: number[];
  if (hidden === null) {
    paTrap = at(1) - at(0);
    candidates = [ratio + 1, ratio - 1, ratio * 2, -ratio, ratio + 2, ratio / 2];
  } else {
    paTrap = hidden === 4 ? at(3) + (at(3) - at(2)) : hidden === 0 ? at(1) - (at(2) - at(1)) : (at(hidden - 1) + at(hidden + 1)) / 2;
    candidates = [answer + ratio, answer * ratio, answer * (ratio + 1), answer - ratio, answer + (at(1) - at(0)), answer * (ratio - 1)];
  }
  const valid = (n: number) => Number.isFinite(n) && key(n) !== key(answer) && key(n) !== 0 && (hidden === null || (Number.isInteger(n) && !shown.includes(key(n))));
  const wrong: number[] = [];
  for (const n of [paTrap, ...shuffle(candidates)]) {
    if (wrong.length === 2) break;
    const v = exact(n);
    if (valid(v) && !wrong.some(w => key(w) === key(v))) wrong.push(v);
  }
  for (let d = 1; wrong.length < 2; d++) {
    for (const n of hidden === null ? [ratio + d, ratio - d, ratio + d / 2] : [answer + d, answer - d]) {
      const v = exact(n);
      if (wrong.length < 2 && valid(v) && !wrong.some(w => key(w) === key(v))) wrong.push(v);
    }
  }
  const options = shuffle([answer, ...wrong]);
  const signature = `${kind}:${hidden ?? '-'}:${first}:${Math.round(ratio * 1e4) / 1e4}`;
  return { kind, terms, hidden, ratio, answer, options, signature };
}
