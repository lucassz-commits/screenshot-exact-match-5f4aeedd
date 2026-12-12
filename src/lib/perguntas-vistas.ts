/** Memória das últimas perguntas, para que uma pergunta demore a se repetir (mesmo depois de atualizar a página). */
import type { Difficulty } from './treasure-game';

export const VISTAS_KEY = 'tesouro-dobrado:vistas';
/** Quantas perguntas lembrar por dificuldade (sempre menos que o total disponível). */
export const VISTAS_MAX: Record<Difficulty, number> = { facil: 120, medio: 240, dificil: 240 };

let memoria: Partial<Record<Difficulty, string[]>> = {};

function ler(): Partial<Record<Difficulty, string[]>> {
  try {
    const bruto = window.localStorage.getItem(VISTAS_KEY);
    if (bruto === null) return memoria;
    const dados: unknown = JSON.parse(bruto);
    if (dados && typeof dados === 'object') return dados as Partial<Record<Difficulty, string[]>>;
  } catch { /* Storage bloqueado: usa a memória da sessão. */ }
  return memoria;
}

export function lerVistas(d: Difficulty): string[] {
  const lista = ler()[d];
  return Array.isArray(lista) ? lista.filter(x => typeof x === 'string') : [];
}

export function registrarVista(d: Difficulty, assinatura: string): void {
  const todas = ler();
  const nova = [...lerVistas(d).filter(x => x !== assinatura), assinatura].slice(-VISTAS_MAX[d]);
  memoria = { ...todas, [d]: nova };
  try { window.localStorage.setItem(VISTAS_KEY, JSON.stringify(memoria)); } catch { /* Continua só na memória. */ }
}

export function limparVistas(): void {
  memoria = {};
  try { window.localStorage.removeItem(VISTAS_KEY); } catch { /* Sem storage. */ }
}
