import { beforeEach, describe, expect, it } from 'vitest';
import { lerVistas, limparVistas, registrarVista, VISTAS_MAX } from './perguntas-vistas';
import { poolSize, type Difficulty } from './treasure-game';

beforeEach(() => limparVistas());

describe('Memória de perguntas vistas', () => {
  it('guarda por dificuldade, sem duplicar', () => {
    registrarVista('facil', 'a'); registrarVista('facil', 'b'); registrarVista('facil', 'a'); registrarVista('medio', 'x');
    expect(lerVistas('facil')).toEqual(['b', 'a']);
    expect(lerVistas('medio')).toEqual(['x']);
    expect(lerVistas('dificil')).toEqual([]);
  });
  it('esquece as mais antigas ao passar do limite', () => {
    for (let i = 0; i < VISTAS_MAX.facil + 10; i++) registrarVista('facil', `q${i}`);
    const v = lerVistas('facil');
    expect(v).toHaveLength(VISTAS_MAX.facil);
    expect(v[0]).toBe('q10');
  });
  it('o limite de memória é menor que o total de perguntas, para sempre sobrar opção nova', () => {
    for (const d of ['facil', 'medio', 'dificil'] as Difficulty[]) expect(VISTAS_MAX[d]).toBeLessThan(poolSize(d));
  });
});
