import { describe, expect, it } from 'vitest';
import { answerSession, DIFFICULTIES, formatNumber, generateQuestion, initialSession, MAX_REWARD, poolSize, rewardFor, type Difficulty } from './treasure-game';

const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ids: Difficulty[] = ['facil', 'medio', 'dificil'];

describe('Recompensas e sessão', () => {
  it('o prêmio dobra a cada acerto seguido até o teto de 32', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(rewardFor)).toEqual([1, 2, 4, 8, 16, 32, 32, 32]);
    expect(MAX_REWARD).toBe(32);
  });
  it('acertar soma o prêmio e aumenta a sequência', () => {
    let s = initialSession;
    for (let i = 0; i < 4; i++) s = answerSession(s, true);
    expect(s).toMatchObject({ score: 15, streak: 4, bestStreak: 4, correct: 4, wrong: 0 });
  });
  it('errar zera a sequência, mas mantém as moedas e a melhor sequência', () => {
    let s = initialSession;
    for (let i = 0; i < 3; i++) s = answerSession(s, true);
    s = answerSession(s, false);
    expect(s).toMatchObject({ score: 7, streak: 0, bestStreak: 3, correct: 3, wrong: 1 });
    expect(answerSession(s, true).score).toBe(8);
  });
  it('formata frações e números grandes', () => {
    expect(formatNumber(0.5)).toBe('1/2');
    expect(formatNumber(1 / 3)).toBe('1/3');
    expect(formatNumber(-1 / 4)).toBe('-1/4');
    expect(formatNumber(1.5)).toBe('3/2');
    expect(formatNumber(1536)).toBe((1536).toLocaleString('pt-BR'));
  });
});

describe('Perguntas', () => {
  it('cada dificuldade tem centenas de perguntas diferentes', () => {
    expect(poolSize('facil')).toBeGreaterThanOrEqual(200);
    expect(poolSize('medio')).toBeGreaterThanOrEqual(400);
    expect(poolSize('dificil')).toBeGreaterThanOrEqual(400);
  });
  for (const d of ids) {
    it(`${d}: sempre 3 alternativas distintas, com a resposta certa dentro, e termos inteiros`, () => {
      const rnd = seeded(7);
      for (let i = 0; i < 1500; i++) {
        const q = generateQuestion(d, rnd);
        expect(q.options).toHaveLength(3);
        expect(new Set(q.options.map(n => Math.round(n * 1e6))).size).toBe(3);
        expect(q.options).toContain(q.answer);
        expect(q.terms.every(Number.isInteger)).toBe(true);
        expect(q.options.every(Number.isFinite)).toBe(true);
        if (q.hidden !== null) {
          expect(q.answer).toBe(q.terms[q.hidden]);
          expect(q.options.every(Number.isInteger)).toBe(true);
          expect(q.options.filter(o => q.terms.some((t, idx) => idx !== q.hidden && t === o))).toHaveLength(0);
        } else {
          expect(q.answer).toBe(q.ratio);
          expect(q.terms[1]).toBe(Math.round((q.terms[0] as number) * q.ratio * 1e6) / 1e6);
        }
      }
    });
  }
  it('as razões respeitam a dificuldade', () => {
    const rnd = seeded(11);
    const ratios = (d: Difficulty) => new Set(Array.from({ length: 800 }, () => generateQuestion(d, rnd).ratio));
    expect([...ratios('facil')].sort()).toEqual([2, 3, 4]);
    expect([...ratios('medio')].every(q => Number.isInteger(q) && q >= -2 && q <= 10)).toBe(true);
    expect([...ratios('dificil')].some(q => q > 0 && q < 1)).toBe(true);
    expect([...ratios('dificil')].some(q => q < 0)).toBe(true);
  });
  it('evita perguntas já vistas enquanto houver outras', () => {
    const rnd = seeded(3);
    const vistas = new Set<string>();
    let repetidas = 0;
    for (let i = 0; i < 100; i++) {
      const q = generateQuestion('facil', rnd, vistas);
      if (vistas.has(q.signature)) repetidas++;
      vistas.add(q.signature);
    }
    expect(repetidas).toBe(0);
  });
  it('a ordem das alternativas muda de pergunta para pergunta', () => {
    const rnd = seeded(5);
    const posicoes = new Set(Array.from({ length: 200 }, () => { const q = generateQuestion('facil', rnd); return q.options.indexOf(q.answer); }));
    expect(posicoes.size).toBe(3);
  });
  it('partidas diferentes começam com perguntas diferentes', () => {
    const primeiras = new Set(Array.from({ length: 30 }, (_, i) => generateQuestion('medio', seeded(i * 101 + 1)).signature));
    expect(primeiras.size).toBeGreaterThan(15);
  });
  it('existem as três dificuldades', () => { expect(DIFFICULTIES.map(d => d.id)).toEqual(ids); });
});
