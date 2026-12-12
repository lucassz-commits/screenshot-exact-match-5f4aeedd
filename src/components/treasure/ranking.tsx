import { useEffect, useState } from 'react';
import { Gamepad2, Trash2, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DEFAULT_DIFFICULTY, DEFAULT_DURATION, DIFFICULTIES, diffLabel, DURATIONS, formatNumber, type Difficulty, type Duration } from '@/lib/treasure-game';
import { filtrarRanking, lerRanking, limparRanking, type RankingEntry } from '@/lib/ranking';
import { somClique, somRanking } from '@/lib/sons';

const medals = ['🥇', '🥈', '🥉'];
const SHOWN = 20;

export function Ranking({ onJogar, inicial }: { onJogar?: () => void; inicial?: { dificuldade: Difficulty; duracao: Duration } | undefined }) {
 const [all,setAll] = useState<RankingEntry[]>([]);
 const [difficulty,setDifficulty] = useState<Difficulty>(inicial?.dificuldade ?? DEFAULT_DIFFICULTY);
 const [duration,setDuration] = useState<Duration>(inicial?.duracao ?? DEFAULT_DURATION);
 const [confirm,setConfirm] = useState(false);
 useEffect(()=>{ setAll(lerRanking()); },[]);
 const list = filtrarRanking(all,difficulty,duration);
 const latest = all.reduce((max,e)=>Math.max(max,e.data),0);
 const clear = () => { if(!confirm){ somClique(); setConfirm(true); setTimeout(()=>setConfirm(false),4000); return; } somClique(); limparRanking(); setAll([]); setConfirm(false); };
 return <section className="lesson-page ranking-page" aria-label="Ranking dos piratas">
  <article className="rank-rules"><h2><Trophy size={22}/>Como o melhor pirata é escolhido?</h2><ol><li>Quem junta <strong>mais moedas</strong> dentro do tempo fica no topo.</li><li>Cada modalidade (dificuldade + tempo) tem o seu próprio ranking.</li><li>Empate? Vence quem teve mais acertos, depois menos erros, depois quem jogou primeiro.</li></ol><p>O ranking fica salvo neste aparelho.</p></article>
  <div className="rank-filters"><div className="opt-group" role="group" aria-label="Dificuldade do ranking">{DIFFICULTIES.map(d=><button type="button" key={d.id} className="opt-chip" aria-pressed={difficulty===d.id} onClick={()=>{somClique();setDifficulty(d.id);}}>{d.label}</button>)}</div><div className="opt-group" role="group" aria-label="Tempo do ranking">{DURATIONS.map(t=><button type="button" key={t} className="opt-chip" aria-pressed={duration===t} onClick={()=>{somClique();setDuration(t);}}>{t} s</button>)}</div></div>
  <h3 className="rank-title">{diffLabel(difficulty)} · {duration} segundos</h3>
  {list.length===0?<div className="rank-empty"><p>Nenhum pirata nesta modalidade ainda.</p><p>Jogue uma partida para ser o primeiro!</p><Button variant="gold" onClick={()=>{somRanking();onJogar?.();}}><Gamepad2/>Ir para o jogo</Button></div>:<>
   <ol className="rank-list">{list.slice(0,SHOWN).map((e,i)=><li key={e.id} className={`rank-row ${i<3?'podium':''} ${e.data===latest?'recent':''}`}><span className="rank-pos">{medals[i]??`${i+1}º`}</span><span className="rank-name">{e.nick}</span><span className="rank-score"><strong>{formatNumber(e.pontos)}</strong> moedas</span><span className="rank-time">{e.acertos} acertos · {e.erros} {e.erros===1?'erro':'erros'}</span></li>)}</ol>
   {list.length>SHOWN&&<p className="rank-more">Mostrando os {SHOWN} melhores de {list.length}.</p>}</>}
  {all.length>0&&<div className="rules-start"><Button variant="wood" onClick={clear}><Trash2/>{confirm?'Toque de novo para apagar tudo':'Limpar todos os rankings'}</Button></div>}
 </section>;
}
