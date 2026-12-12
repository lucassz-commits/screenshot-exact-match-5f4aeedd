export const GOAL = 500;
export const INITIAL_LIVES = 3;
export type Question = { terms: number[]; ratio: number; hidden: number | null; kind: 'next' | 'hidden' | 'ratio'; answer: number; options: number[]; explanation: string };
export type GameState = { bank: number; pot: number; streak: number; lives: number; round: number };
export const initialGame: GameState = { bank: 0, pot: 0, streak: 0, lives: INITIAL_LIVES, round: 1 };
export const rewardFor = (streak: number) => 2 ** streak;
export const formatNumber = (n: number) => n === 0.5 ? '1/2' : n.toLocaleString('pt-BR');
export function answerGame(state: GameState, correct: boolean): GameState {
  return correct ? { ...state, pot: state.pot + rewardFor(state.streak), streak: state.streak + 1 } : { ...state, pot: 0, streak: 0, lives: Math.max(0, state.lives - 1) };
}
export function bankGame(state: GameState): GameState {
  return state.pot === 0 ? state : { ...state, bank: state.bank + state.pot, pot: 0, streak: 0 };
}
export function generateQuestion(round: number, random: () => number = Math.random): Question {
  const pick = <T,>(values: T[]): T => { const value = values[Math.floor(random() * values.length)]; if (value === undefined) throw new Error('Empty choice'); return value; };
  const ratio = round <= 4 ? 2 : pick(round <= 9 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 10, -2, -3, 0.5]);
  const first = ratio === 0.5 ? pick([16, 32, 48, 64, 80]) : Math.floor(random() * (round <= 4 ? 5 : 4)) + 1;
  const terms = Array.from({ length: 5 }, (_, i) => first * ratio ** i);
  const kind = round <= 4 ? 'next' : pick<Question['kind']>(['next', 'hidden', 'ratio']);
  const hidden = kind === 'ratio' ? null : kind === 'next' ? 4 : 2;
  const answer = kind === 'ratio' ? ratio : first * ratio ** (hidden ?? 0);
  const previous = first * ratio ** ((hidden ?? 1) - 1);
  const before = first * ratio ** ((hidden ?? 2) - 2);
  const traps = kind === 'ratio' ? [(terms[1] ?? 0) - first, ratio + 1, ratio - 1] : [previous + (previous - before), previous + ratio, previous * (ratio + 1)];
  const wrong = [...new Set(traps)].filter(n => n !== answer);
  for (let delta = 1; wrong.length < 2; delta++) { const n = answer + delta; if (!wrong.includes(n)) wrong.push(n); }
  const options = [answer, ...wrong.slice(0, 2)];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const a = options[i]; const b = options[j]; if (a !== undefined && b !== undefined) { options[i] = b; options[j] = a; } }
  const explanation = `Razão: q = ${formatNumber(terms[1] ?? 0)} ÷ ${formatNumber(first)} = ${formatNumber(ratio)}.${kind === 'ratio' ? '' : ` ${kind === 'next' ? 'Próximo termo' : 'Termo escondido'}: ${formatNumber(previous)} × ${formatNumber(ratio)} = ${formatNumber(answer)}.`}`;
  return { terms, ratio, kind, hidden, answer, options, explanation };
}
/** Tempo (em segundos) por pergunta: quanto mais moedas no cofre, mais rápido o cronômetro. */
export const TIERS = [
  { from: 0, seconds: 25, name: 'Águas tranquilas' },
  { from: 100, seconds: 20, name: 'Mar aberto' },
  { from: 200, seconds: 16, name: 'Ventania' },
  { from: 300, seconds: 13, name: 'Tempestade' },
  { from: 400, seconds: 10, name: 'Olho do furacão' },
] as const;
export const tierIndexFor = (bank: number) => TIERS.reduce((found, tier, i) => (bank >= tier.from ? i : found), 0);
export const timeLimitFor = (bank: number): number => TIERS[tierIndexFor(bank)]?.seconds ?? 25;
export const tierName = (bank: number): string => TIERS[tierIndexFor(bank)]?.name ?? 'Águas tranquilas';
/** Estourar o tempo conta como um erro. */
export const timeoutGame = (state: GameState): GameState => answerGame(state, false);
