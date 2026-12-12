import { beforeEach, describe, expect, it } from 'vitest';
import { compararRanking, filtrarRanking, lerRanking, limparNick, limparRanking, NICK_MAX, salvarResultado, type RankingEntry } from './ranking';

const base = { acertos: 5, erros: 1, melhorSequencia: 3, dificuldade: 'facil' as const, duracao: 30 as const };
beforeEach(() => limparRanking());

describe('Ranking por modalidade', () => {
  it('ordena por moedas, depois acertos, depois menos erros', () => {
    salvarResultado({ ...base, nick: 'B', pontos: 40 });
    salvarResultado({ ...base, nick: 'A', pontos: 90 });
    salvarResultado({ ...base, nick: 'C', pontos: 40, acertos: 7 });
    salvarResultado({ ...base, nick: 'D', pontos: 40, acertos: 7, erros: 0 });
    expect(lerRanking().map(e => e.nick)).toEqual(['A', 'D', 'C', 'B']);
  });
  it('empate total: quem jogou primeiro fica na frente', () => {
    const a = { ...base, id: 'a', nick: 'A', pontos: 10, data: 1 } as RankingEntry;
    const b = { ...a, id: 'b', nick: 'B', data: 2 };
    expect([b, a].sort(compararRanking).map(e => e.nick)).toEqual(['A', 'B']);
  });
  it('separa os rankings por dificuldade e por tempo', () => {
    salvarResultado({ ...base, nick: 'F30', pontos: 50 });
    salvarResultado({ ...base, nick: 'F60', pontos: 120, duracao: 60 });
    salvarResultado({ ...base, nick: 'H30', pontos: 200, dificuldade: 'dificil' });
    const todos = lerRanking();
    expect(filtrarRanking(todos, 'facil', 30).map(e => e.nick)).toEqual(['F30']);
    expect(filtrarRanking(todos, 'facil', 60).map(e => e.nick)).toEqual(['F60']);
    expect(filtrarRanking(todos, 'dificil', 30).map(e => e.nick)).toEqual(['H30']);
    expect(filtrarRanking(todos, 'medio', 90)).toEqual([]);
  });
  it('a posição é calculada dentro da modalidade', () => {
    salvarResultado({ ...base, nick: 'Forte', pontos: 500, dificuldade: 'dificil' });
    const r = salvarResultado({ ...base, nick: 'Novato', pontos: 5 });
    expect(r.posicao).toBe(1);
    expect(salvarResultado({ ...base, nick: 'Melhor', pontos: 80 }).posicao).toBe(1);
    expect(salvarResultado({ ...base, nick: 'Meio', pontos: 20 }).posicao).toBe(2);
  });
  it('apelido: tira espaços sobrando, limita o tamanho e nunca fica vazio', () => {
    expect(limparNick('  Capitão   Jack  ')).toBe('Capitão Jack');
    expect(limparNick('x'.repeat(40))).toHaveLength(NICK_MAX);
    expect(salvarResultado({ ...base, nick: '   ', pontos: 1 }).entry.nick).toBe('Pirata');
  });
  it('limpar apaga todas as modalidades', () => {
    salvarResultado({ ...base, nick: 'A', pontos: 1 });
    limparRanking();
    expect(lerRanking()).toEqual([]);
  });
});
