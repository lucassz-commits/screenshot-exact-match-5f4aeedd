import { useEffect, useState } from 'react';
import { Gamepad2, Trash2, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatarTempo, lerRanking, limparRanking, type RankingEntry } from '@/lib/ranking';
import { somClique, somRanking } from '@/lib/sons';

const medals = ['🥇', '🥈', '🥉'];
const SHOWN = 20;

export function Ranking({ onJogar }: { onJogar?: () => void }) {
 const [list,setList] = useState<RankingEntry[]>([]);
 const [confirm,setConfirm] = useState(false);
 useEffect(()=>{ setList(lerRanking()); },[]);
 const latest = list.reduce((max,e)=>Math.max(max,e.data),0);
 const clear = () => { if(!confirm){ somClique(); setConfirm(true); setTimeout(()=>setConfirm(false),4000); return; } somClique(); limparRanking(); setList([]); setConfirm(false); };
 return <section className="lesson-page ranking-page" aria-label="Ranking dos piratas">
  <article className="rank-rules"><h2><Trophy size={22}/>Como o melhor pirata é escolhido?</h2><ol><li><strong>Mais acertos</strong> na partida.</li><li>Se empatar, vence quem gastou <strong>menos tempo</strong> respondendo. Quando o tempo esgota, conta a rodada inteira.</li><li>Se ainda empatar, fica na frente quem jogou primeiro.</li></ol><p>🏆 marca quem chegou às 500 moedas. O ranking fica salvo neste aparelho.</p></article>
  {list.length===0?<div className="rank-empty"><p>Nenhum pirata no ranking ainda.</p><p>Jogue uma partida para ser o primeiro!</p><Button variant="gold" onClick={()=>{somRanking();onJogar?.();}}><Gamepad2/>Ir para o jogo</Button></div>:<>
   <ol className="rank-list">{list.slice(0,SHOWN).map((e,i)=><li key={e.id} className={`rank-row ${i<3?'podium':''} ${e.data===latest?'recent':''}`}><span className="rank-pos">{medals[i]??`${i+1}º`}</span><span className="rank-name">{e.nick}{e.venceu&&<span title="Chegou às 500 moedas"> 🏆</span>}</span><span className="rank-score"><strong>{e.acertos}</strong> acertos</span><span className="rank-time">{formatarTempo(e.tempoMs)}</span></li>)}</ol>
   {list.length>SHOWN&&<p className="rank-more">Mostrando os {SHOWN} melhores de {list.length}.</p>}
   <div className="rules-start"><Button variant="wood" onClick={clear}><Trash2/>{confirm?'Toque de novo para apagar tudo':'Limpar ranking'}</Button></div></>}
 </section>;
}
