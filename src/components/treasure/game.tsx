import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Heart, LockKeyhole, RotateCcw, ShieldCheck, Sparkles, Timer, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { answerGame, bankGame, formatNumber, generateQuestion, GOAL, initialGame, rewardFor, tierIndexFor, tierName, timeLimitFor, timeoutGame, type GameState, type Question } from '@/lib/treasure-game';
import { formatarTempo, limparNick, lerRanking, NICK_MAX, salvarResultado } from '@/lib/ranking';
import { somAcerto, somClique, somDerrota, somErro, somGuardar, somInicio, somPerderVida, somTempoEsgotado, somTique, somVitoria } from '@/lib/sons';
import { Chest, Coin, Compass } from './art';

type Stats = { correct: number; answered: number; timeMs: number };
const noStats: Stats = { correct: 0, answered: 0, timeMs: 0 };

/** `active` pausa o cronômetro quando a aba do jogo não está visível. */
export function Game({ active = true, onVerRanking }: { active?: boolean; onVerRanking?: () => void }) {
 const [phase,setPhase] = useState<'nick'|'playing'>('nick');
 const [nick,setNick] = useState('');
 const [state,setState] = useState<GameState>({...initialGame});
 const [stats,setStats] = useState<Stats>(noStats);
 const [place,setPlace] = useState<number|null>(null);
 const [question,setQuestion] = useState<Question|null>(null);
 const [selected,setSelected] = useState<number|null>(null);
 const [timedOut,setTimedOut] = useState(false);
 const [limit,setLimit] = useState(timeLimitFor(0));
 const [notice,setNotice] = useState('');
 const [timeLeft,setTimeLeft] = useState(timeLimitFor(0)*1000);
 const [shake,setShake] = useState(false);
 const remaining = useRef(timeLimitFor(0)*1000);
 const onTimeout = useRef<() => void>(() => {});
 const won = state.bank >= GOAL;
 const lost = state.lives === 0;
 const finished = won || lost;
 const playing = phase === 'playing';
 const answered = selected !== null || timedOut;
 const correct = selected !== null && selected === question?.answer;
 const secs = Math.ceil(timeLeft/1000);
 const cleanNick = limparNick(nick);
 const nickTaken = cleanNick !== '' && phase === 'nick' && lerRanking().some(e => e.nick.toLowerCase() === cleanNick.toLowerCase());
 const resetTimer = (seconds:number) => { setLimit(seconds); remaining.current = seconds*1000; setTimeLeft(remaining.current); };
 const punish = (ns:GameState) => { setShake(true); setTimeout(()=>setShake(false),450); somPerderVida(); if(ns.lives===0) setTimeout(somDerrota,600); };
 const finish = (ns:GameState, st:Stats, venceu:boolean) => {
  const r = salvarResultado({ nick: cleanNick, acertos: st.correct, tempoMs: st.timeMs, perguntas: st.answered, moedas: ns.bank, venceu });
  setPlace(r.posicao);
 };
 const start = (e: React.FormEvent) => {
  e.preventDefault();
  if(cleanNick==='') return;
  somInicio();
  setState({...initialGame}); setStats(noStats); setPlace(null);
  setQuestion(generateQuestion(1)); setSelected(null); setTimedOut(false); setNotice(''); resetTimer(timeLimitFor(0));
  setPhase('playing');
 };
 const newMatch = () => { somClique(); setNick(''); setPhase('nick'); };
 const respond = (value:number) => {
  if(answered || finished || !question || !playing) return;
  const ok = value === question.answer;
  const ns = answerGame(state,ok);
  const spent = Math.min(limit*1000, limit*1000 - remaining.current);
  const st = { correct: stats.correct + (ok?1:0), answered: stats.answered + 1, timeMs: stats.timeMs + spent };
  setSelected(value); setState(ns); setStats(st);
  if(ok) somAcerto(ns.streak); else { somErro(); punish(ns); }
  if(ns.lives===0) finish(ns,st,false);
 };
 onTimeout.current = () => {
  if(answered || finished || !question || !playing) return;
  const ns = timeoutGame(state);
  const st = { correct: stats.correct, answered: stats.answered + 1, timeMs: stats.timeMs + limit*1000 };
  setTimedOut(true); setState(ns); setStats(st);
  somTempoEsgotado(); punish(ns);
  if(ns.lives===0) finish(ns,st,false);
 };
 useEffect(()=>{
  if(!playing || !question || answered || finished || !active) return;
  const id = setInterval(()=>{
   const before = remaining.current;
   remaining.current = Math.max(0,before-100);
   setTimeLeft(remaining.current);
   if(remaining.current>0 && remaining.current<=5000 && Math.ceil(before/1000)!==Math.ceil(remaining.current/1000)) somTique();
   if(remaining.current===0){ clearInterval(id); onTimeout.current(); }
  },100);
  return ()=>clearInterval(id);
 },[playing,question,answered,finished,active]);
 const bank = () => { const ns = bankGame(state); if(ns===state) return; setState(ns); if(ns.bank>=GOAL){ somVitoria(); finish(ns,stats,true); } else { somGuardar(); if(tierIndexFor(ns.bank)>tierIndexFor(state.bank)) setNotice(`⚡ ${tierName(ns.bank)}! A partir da próxima pergunta, só ${timeLimitFor(ns.bank)} segundos para responder.`); } };
 const next = () => { somClique(); const round=state.round+1; setState(s=>({...s,round})); setQuestion(generateQuestion(round)); setSelected(null); setTimedOut(false); setNotice(''); resetTimer(timeLimitFor(state.bank)); };
 const verRanking = () => { somClique(); onVerRanking?.(); };
 return <div className={`game-layout ${shake?'shake':''}`}><div className="barrel-zone"><Compass className="decor-compass"/><Coin className="decor-coin"/><Coin className="decor-coin second"/><section className={`barrel ${playing && answered && !finished?'answered':''}`} aria-label="Tabuleiro do jogo">{!playing?<form className="nick-screen" onSubmit={start}><Chest open={false} className="chest"/><h2>Quem vai navegar?</h2><label htmlFor="nick" className="nick-label">Digite o apelido do pirata</label><input id="nick" className="nick-input" value={nick} maxLength={NICK_MAX} autoComplete="off" autoCapitalize="words" placeholder="Ex.: Capitão Jack" onChange={e=>setNick(e.target.value)}/>{nickTaken&&<p className="nick-warning">Esse apelido já está no ranking. Use outro para não confundir os jogadores.</p>}<p className="nick-hint">A cada partida, um novo apelido. Mais acertos e menos tempo sobem no ranking!</p><Button variant="gold" type="submit" disabled={cleanNick===''}>Começar<ArrowRight/></Button></form>:finished?<div className="final-screen" role="status"><Chest open={won} className="chest"/>{won&&<div className="flying-coins"><Coin className="coin"/><Coin className="coin"/><Coin className="coin"/></div>}<h2>{won?'Você encontrou o Tesouro Dobrado!':'O navio afundou…'}</h2><p>{won?`Uma aventura digna de um capitão, ${cleanNick}!`:`Tente de novo, ${cleanNick}. Uma nova aventura espera!`}</p><div className="final-total">{formatNumber(state.bank)} moedas no cofre</div><div className="final-stats"><span><strong>{stats.correct}</strong> acertos</span><span><strong>{formatarTempo(stats.timeMs)}</strong> de tempo</span>{place!==null&&<span><strong>{place}º</strong> no ranking</span>}</div><div className="final-formula">Com n acertos seguidos você junta <strong>2ⁿ − 1 moedas</strong> (a soma da PG).</div><div className="final-actions"><Button variant="gold" onClick={newMatch}><RotateCcw/>Nova partida</Button><Button variant="wood" onClick={verRanking}><Trophy/>Ver ranking</Button></div></div>:<><div className="round-label">⚓ {cleanNick} · Rodada {String(state.round).padStart(2,'0')} · {tierName(state.bank)} · {limit}s</div><div className={`timer ${secs<=5 && !answered?'urgent':''}`} role="timer" aria-label={`Tempo restante: ${secs} segundos`}><Timer size={16}/><div className="timer-track"><div className="timer-fill" style={{width:`${Math.max(0,Math.min(100,timeLeft/(limit*1000)*100))}%`}}/></div><span>{secs}s</span></div>{notice&&<p className="speed-notice" role="status">{notice}</p>}<h2>{question?.kind==='hidden'?'Qual termo está escondido?':question?.kind==='ratio'?'Qual é a razão desta PG?':'Qual é o próximo termo da PG?'}</h2><div className="term-row">{question ? question.terms.slice(0,question.kind==='ratio'?4:5).map((term,i)=><div key={i} className={`term ${i===question.hidden?'hidden-term':''}`}><span>{i===question.hidden?'?':formatNumber(term)}</span></div>):[3,6,12,24].map(n=><div className="term" key={n}>{n}</div>)}</div><p className="choice-label">{!answered?'Escolha a resposta e conquiste suas moedas':timedOut?'O tempo acabou! O mapa revelou a resposta.':'O mapa revelou a resposta!'}</p><div className="answer-row">{question?.options.map((value,i)=><Button key={value} variant="answer" disabled={answered} data-result={answered?(value===question.answer?'correct':value===selected?'wrong':undefined):undefined} aria-label={`Resposta ${formatNumber(value)}`} onClick={()=>respond(value)}><span className="answer-letter">{['A','B','C'][i]}</span>{formatNumber(value)}</Button>)}</div>{!answered?<p className="barrel-note"><Sparkles size={13}/>Cada acerto é um passo mais perto do tesouro.</p>:<div className={`feedback ${correct?'':'wrong'}`} role="status"><strong>{correct?`Muito bem! +${formatNumber(rewardFor(state.streak-1))} moedas`:timedOut?'Tempo esgotado! Você perdeu uma vida.':'Arrr! Você perdeu uma vida.'}</strong><p>{question?.explanation}</p><p>{correct?'O prêmio dobra: é uma PG de razão 2.':'O tesouro na mão foi perdido. O cofre continua seguro.'}</p><Button variant="gold" onClick={next}>Continuar<ArrowRight/></Button></div>}</>}</section></div><aside className="side-panel" aria-label="Seu tesouro"><div className="bank-plaque"><div className="small-label">Seu cofre</div><div className="bank-total"><Coin className="coin"/><span>{formatNumber(state.bank)}</span></div><p className="goal-label">de {GOAL} moedas para vencer</p><div className="progress-track" role="progressbar" aria-label="Meta de moedas" aria-valuenow={state.bank} aria-valuemin={0} aria-valuemax={GOAL}><div className="progress-fill" style={{width:`${Math.min(100,state.bank/GOAL*100)}%`}}/></div><div className="lives-row"><span>Vidas a bordo</span><div className="hearts" aria-label={`${state.lives} vidas restantes`}>{[0,1,2].map(i=><Heart key={i} size={21} fill="currentColor" className={i>=state.lives?'heart-empty':''}/>)}</div></div><div className="stats-row"><span>Acertos <strong>{stats.correct}</strong></span><span>Tempo <strong>{formatarTempo(stats.timeMs)}</strong></span></div></div><div className="pot-zone"><div className="small-label">Tesouro na mão</div><Chest className="chest" open={state.pot>0}/>{correct&&answered&&!finished&&<div className="flying-coins" key={state.streak}><Coin className="coin"/><Coin className="coin"/><Coin className="coin"/></div>}<div className="pot-value" aria-live="polite">{formatNumber(state.pot)} <span className="text-base">moedas</span></div><div className="next-prize">Próximo prêmio <strong>+{formatNumber(rewardFor(state.streak))}</strong></div><Button variant="gold" className="bank-button" disabled={!playing||state.pot===0||finished} onClick={bank}><LockKeyhole/>Guardar no cofre</Button><p className="safety-note"><ShieldCheck className="inline mr-1" size={11}/>O que está no cofre é seu. Sem riscos!</p></div></aside></div>;
}
