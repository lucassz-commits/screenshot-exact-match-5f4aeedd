import { beforeEach, describe, expect, it } from 'vitest';
import { compararRanking, formatarTempo, limparNick, limparRanking, lerRanking, ordenarRanking, salvarResultado, type RankingEntry } from './ranking';

const e = (nick: string, acertos: number, tempoMs: number, data = 1): RankingEntry => ({ id: nick, nick, acertos, tempoMs, perguntas: acertos, moedas: 0, venceu: false, data });
const base = { perguntas: 10, moedas: 100, venceu: false };

describe('Ranking', () => {
  beforeEach(() => limparRanking());
  it('mais acertos vence', () => { expect(ordenarRanking([e('A', 5, 1000), e('B', 9, 90000)]).map(x => x.nick)).toEqual(['B', 'A']); });
  it('empate em acertos: menor tempo total vence', () => { expect(ordenarRanking([e('A', 9, 50000), e('B', 9, 40000)]).map(x => x.nick)).toEqual(['B', 'A']); });
  it('empate total: quem jogou primeiro fica na frente', () => { expect(compararRanking(e('A', 9, 40000, 1), e('B', 9, 40000, 2))).toBeLessThan(0); });
  it('salva, ordena e devolve a posição', () => {
    salvarResultado({ nick: 'Ana', acertos: 6, tempoMs: 60000, ...base });
    salvarResultado({ nick: 'Beto', acertos: 9, tempoMs: 80000, ...base });
    const r = salvarResultado({ nick: 'Caio', acertos: 9, tempoMs: 70000, ...base });
    expect(r.posicao).toBe(1);
    expect(lerRanking().map(x => x.nick)).toEqual(['Caio', 'Beto', 'Ana']);
  });
  it('limpa o ranking', () => { salvarResultado({ nick: 'Ana', acertos: 1, tempoMs: 1, ...base }); limparRanking(); expect(lerRanking()).toEqual([]); });
  it('apelido: tira espaços extras e limita a 16 letras', () => { expect(limparNick('  Capitão   Jack  ')).toBe('Capitão Jack'); expect(limparNick('a'.repeat(40))).toHaveLength(16); });
  it('formata o tempo', () => { expect(formatarTempo(12400)).toBe('12,4 s'); expect(formatarTempo(65000)).toBe('1min 05s'); });
});
