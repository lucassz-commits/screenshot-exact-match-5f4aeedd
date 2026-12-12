/** Ranking do Tesouro Dobrado. Fica salvo no navegador deste aparelho. */
export type RankingEntry = {
  id: string;
  nick: string;
  acertos: number;
  /** Tempo total gasto respondendo, em milissegundos (tempo esgotado conta o tempo inteiro). */
  tempoMs: number;
  perguntas: number;
  moedas: number;
  venceu: boolean;
  data: number;
};
export const RANKING_KEY = 'tesouro-dobrado:ranking';
export const RANKING_MAX = 50;
export const NICK_MAX = 16;

let memoria: RankingEntry[] = [];

/** Regra do melhor: 1º mais acertos; empate: menor tempo total; novo empate: quem jogou primeiro. */
export const compararRanking = (a: RankingEntry, b: RankingEntry): number =>
  b.acertos - a.acertos || a.tempoMs - b.tempoMs || a.data - b.data;
export const ordenarRanking = (lista: RankingEntry[]): RankingEntry[] => [...lista].sort(compararRanking);

export const limparNick = (valor: string): string => valor.replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);

export function formatarTempo(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  if (s < 60) return `${s.toFixed(1).replace('.', ',')} s`;
  const min = Math.floor(s / 60);
  const resto = Math.floor(s % 60);
  return `${min}min ${String(resto).padStart(2, '0')}s`;
}

const valido = (e: unknown): e is RankingEntry => {
  if (!e || typeof e !== 'object') return false;
  const r = e as Record<string, unknown>;
  return typeof r['id'] === 'string' && typeof r['nick'] === 'string' && typeof r['acertos'] === 'number' && typeof r['tempoMs'] === 'number'
    && typeof r['perguntas'] === 'number' && typeof r['moedas'] === 'number' && typeof r['venceu'] === 'boolean' && typeof r['data'] === 'number';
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

export function salvarResultado(dados: Omit<RankingEntry, 'id' | 'data'>): { entry: RankingEntry; lista: RankingEntry[]; posicao: number } {
  const entry: RankingEntry = { ...dados, nick: limparNick(dados.nick) || 'Pirata', id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, data: Date.now() };
  const lista = ordenarRanking([...lerRanking(), entry]).slice(0, RANKING_MAX);
  gravar(lista);
  const posicao = lista.findIndex(e => e.id === entry.id) + 1;
  return { entry, lista, posicao };
}

export function limparRanking(): void {
  gravar([]);
  try { window.localStorage.removeItem(RANKING_KEY); } catch { /* Sem storage. */ }
}
