/** Ranking do Tesouro Dobrado: um ranking para cada modalidade (dificuldade + tempo). Fica salvo neste aparelho. */
import type { Difficulty, Duration } from './treasure-game';

export type RankingEntry = {
  id: string;
  nick: string;
  /** Moedas juntadas dentro do tempo. */
  pontos: number;
  acertos: number;
  erros: number;
  melhorSequencia: number;
  dificuldade: Difficulty;
  duracao: Duration;
  data: number;
};
export const RANKING_KEY = 'tesouro-dobrado:ranking-v2';
export const RANKING_MAX = 300;
export const NICK_MAX = 16;

let memoria: RankingEntry[] = [];

/** Regra do melhor: mais moedas; empate: mais acertos; depois menos erros; depois quem jogou primeiro. */
export const compararRanking = (a: RankingEntry, b: RankingEntry): number =>
  b.pontos - a.pontos || b.acertos - a.acertos || a.erros - b.erros || a.data - b.data;
export const ordenarRanking = (lista: RankingEntry[]): RankingEntry[] => [...lista].sort(compararRanking);
export const filtrarRanking = (lista: RankingEntry[], dificuldade: Difficulty, duracao: Duration): RankingEntry[] =>
  ordenarRanking(lista.filter(e => e.dificuldade === dificuldade && e.duracao === duracao));

export const limparNick = (valor: string): string => valor.replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);

const valido = (e: unknown): e is RankingEntry => {
  if (!e || typeof e !== 'object') return false;
  const r = e as Record<string, unknown>;
  return typeof r['id'] === 'string' && typeof r['nick'] === 'string' && typeof r['pontos'] === 'number' && typeof r['acertos'] === 'number'
    && typeof r['erros'] === 'number' && typeof r['melhorSequencia'] === 'number' && typeof r['data'] === 'number'
    && (r['dificuldade'] === 'facil' || r['dificuldade'] === 'medio' || r['dificuldade'] === 'dificil') && typeof r['duracao'] === 'number';
};

export function lerRanking(): RankingEntry[] {
  try {
    const bruto = window.localStorage.getItem(RANKING_KEY);
    if (bruto === null) return ordenarRanking(memoria);
    const lista: unknown = JSON.parse(bruto);
    if (Array.isArray(lista)) return ordenarRanking(lista.filter(valido));
  } catch { /* Storage bloqueado ou dados inválidos: usa a memória da sessão. */ }
  return ordenarRanking(memoria);
}

function gravar(lista: RankingEntry[]): void {
  memoria = lista;
  try { window.localStorage.setItem(RANKING_KEY, JSON.stringify(lista)); } catch { /* Continua só na memória. */ }
}

export function salvarResultado(dados: Omit<RankingEntry, 'id' | 'data'>): { entry: RankingEntry; posicao: number; total: number } {
  const entry: RankingEntry = { ...dados, nick: limparNick(dados.nick) || 'Pirata', id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, data: Date.now() };
  const todos = ordenarRanking([...lerRanking(), entry]).slice(0, RANKING_MAX);
  gravar(todos);
  const daModalidade = filtrarRanking(todos, dados.dificuldade, dados.duracao);
  const posicao = daModalidade.findIndex(e => e.id === entry.id) + 1;
  return { entry, posicao: posicao || daModalidade.length + 1, total: daModalidade.length };
}

export function limparRanking(): void {
  gravar([]);
  try { window.localStorage.removeItem(RANKING_KEY); } catch { /* Sem storage. */ }
}
