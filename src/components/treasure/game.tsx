import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame, RotateCcw, Timer, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { answerSession, DEFAULT_DIFFICULTY, DEFAULT_DURATION, DIFFICULTIES, diffLabel, DURATIONS, formatNumber, generateQuestion, initialSession, PENALTY_SECONDS, rewardFor, type Difficulty, type Duration, type Question, type Session } from '@/lib/treasure-game';
import { lerVistas, registrarVista } from '@/lib/perguntas-vistas';
import { filtrarRanking, limparNick, lerRanking, NICK_MAX, salvarResultado, type RankingEntry } from '@/lib/ranking';
import { somAcerto, somClique, somErro, somInicio, somTempoEsgotado, somTique, somVitoria } from '@/lib/sons';
import { Chest, Coin, Compass } from './art';

type Phase = 'setup' | 'playing' | 'done';
type Modalidade = { dificuldade: Difficulty; duracao: Duration };

/** `active` pausa o relógio quando a aba do jogo não está visível. */
export function Game({ active = true, onVerRanking }: { active?: boolean; onVerRanking?: (m: Modalidade) => void }) {
 const [phase,setPhase] = useState<Phase>('setup');
 const [nick,setNick] = useState('');
 const [difficulty,setDifficulty] = useState<Difficulty>(DEFAULT_DIFFICULTY);
 const [duration,setDuration] = useState<Duration>(DEFAULT_DURATION);
 const [session,setSession] = useState<Session>(initialSession);
 const [question,setQuestion] = useState<Question|null>(null);
 const [selected,setSelected] = useState<number|null>(null);
 const [timeLeft,setTimeLeft] = useState(DEFAULT_DURATION*1000);
 const [gain,setGain] = useState<{ok:boolean;text:string}|null>(null);
 const [place,setPlace] = useState<number|null>(null);
 const [record,setRecord] = useState<RankingEntry|undefined>();
 const [taken,setTaken] = useState(false);
 const [shake,setShake] = useState(false);
 const remaining = useRef(DEFAULT_DURATION*1000);
 const sessionRef = useRef<Session>(initialSession);
 const phaseRef = useRef<Phase>('setup');
 const locked = useRef(false);
 const saved = useRef(false);
 const advance = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const finishRef = useRef<() => void>(() => {});
 const playing = phase === 'playing';
 const cleanNick = limparNick(nick);
 const secs = Math.ceil(timeLeft/1000);
 const goPhase = (p:Phase) => { phaseRef.current = p; setPhase(p); };

 useEffect(()=>{ if(phase==='playing') return; setRecord(filtrarRanking(lerRanking(),difficulty,duration)[0]); },[phase,difficulty,duration]);
 useEffect(()=>{ setTaken(phase==='setup' && cleanNick!=='' && lerRanking().some(e=>e.nick.toLowerCase()===cleanNick.toLowerCase())); },[phase,cleanNick]);
 useEffect(()=>()=>{ clearTimeout(advance.current); },[]);

 const nextQuestion = () => {
  const q = generateQuestion(difficulty, Math.random, new Set(lerVistas(difficulty)));
  registrarVista(difficulty, q.signature);
  setQuestion(q); setSelected(null); locked.current = false;
 };
 finishRef.current = () => {
  if(saved.current) return;
  saved.current = true;
  clearTimeout(advance.current);
  goPhase('done');
  const s = sessionRef.current;
  const r = salvarResultado({ nick: cleanNick, pontos: s.score, acertos: s.correct, erros: s.wrong, melhorSequencia: s.bestStreak, dificuldade: difficulty, duracao: duration });
  setPlace(r.posicao);
  somTempoEsgotado();
  if(r.posicao<=3 && s.score>0) setTimeout(somVitoria,800);
 };
 const start = (e: React.FormEvent) => {
  e.preventDefault();
  if(cleanNick==='') return;
  somInicio();
  remaining.current = duration*1000; setTimeLeft(remaining.current);
  sessionRef.current = initialSession; setSession(initialSession);
  saved.current = false; setGain(null); setPlace(null);
  nextQuestion();
  goPhase('playing');
 };
 const newMatch = () => { somClique(); setNick(''); goPhase('setup'); };
 const respond = (value:number) => {
  if(phaseRef.current!=='playing' || locked.current || !question) return;
  locked.current = true;
  const ok = value === question.answer;
  const prize = rewardFor(sessionRef.current.streak);
  const ns = answerSession(sessionRef.current, ok);
  sessionRef.current = ns; setSession(ns); setSelected(value);
  if(ok){ somAcerto(ns.streak); setGain({ok:true,text:`+${formatNumber(prize)} moedas`}); }
  else {
   somErro();
   remaining.current = Math.max(0, remaining.current - PENALTY_SECONDS*1000); setTimeLeft(remaining.current);
   setGain({ok:false,text:`−${PENALTY_SECONDS} segundos`});
   setShake(true); setTimeout(()=>setShake(false),450);
   if(remaining.current===0){ finishRef.current(); return; }
  }
  advance.current = setTimeout(()=>{ if(phaseRef.current==='playing') nextQuestion(); }, ok ? 350 : 800);
 };
 useEffect(()=>{
  if(!playing || !active) return;
  const id = setInterval(()=>{
   const before = remaining.current;
   remaining.current = Math.max(0,before-100);
   setTimeLeft(remaining.current);
   if(remaining.current>0 && remaining.current<=5000 && Math.ceil(before/1000)!==Math.ceil(remaining.current/1000)) somTique();
   if(remaining.current===0){ clearInterval(id); finishRef.current(); }
  },100);
  return ()=>clearInterval(id);
 },[playing,active]);
 const verRanking = () => { somClique(); onVerRanking?.({dificuldade:difficulty,duracao:duration}); };
 const podium = place!==null && place<=3 && session.score>0;
 const title = question?.kind==='ratio' ? 'Qual é a razão desta PG?' : question?.kind==='next' ? 'Qual é o próximo termo da PG?' : question?.kind==='first' ? 'Qual é o primeiro termo da PG?' : 'Qual termo está escondido?';

 return <div className={`game-layout ${shake?'shake':''}`}><div className="barrel-zone"><Compass className="decor-compass"/><Coin className="decor-coin"/><Coin className="decor-coin second"/><section className={`barrel ${playing && selected!==null?'answered':''}`} aria-label="Tabuleiro do jogo">{phase==='setup'?<form className="nick-screen" onSubmit={start}><Chest open={false} className="chest"/><h2>Quem vai navegar?</h2><label htmlFor="nick" className="nick-label">Digite o apelido do pirata</label><input id="nick" className="nick-input" value={nick} maxLength={NICK_MAX} autoComplete="off" autoCapitalize="words" placeholder="Ex.: Capitão Jack" onChange={e=>setNick(e.target.value)}/>{taken&&<p className="nick-warning">Esse apelido já está no ranking. Use outro para não confundir os jogadores.</p>}<div className="setup-label" id="lbl-dif">Dificuldade</div><div className="opt-group" role="group" aria-labelledby="lbl-dif">{DIFFICULTIES.map(d=><button type="button" key={d.id} className="opt-chip" aria-pressed={difficulty===d.id} onClick={()=>{somClique();setDifficulty(d.id);}}>{d.label}<small>{d.hint}</small></button>)}</div><div className="setup-label" id="lbl-time">Tempo da partida</div><div className="opt-group" role="group" aria-labelledby="lbl-time">{DURATIONS.map(t=><button type="button" key={t} className="opt-chip" aria-pressed={duration===t} onClick={()=>{somClique();setDuration(t);}}>{t} segundos</button>)}</div>{record&&<p className="record-line">🏆 Recorde: <strong>{record.nick}</strong> com {formatNumber(record.pontos)} moedas</p>}<p className="nick-hint">Junte o máximo de moedas antes do tempo acabar. A cada partida, um novo apelido!</p><Button variant="gold" type="submit" disabled={cleanNick===''}>Começar<ArrowRight/></Button></form>:phase==='done'?<div className="final-screen" role="status"><Chest open={podium} className="chest"/>{podium&&<div className="flying-coins"><Coin className="coin"/><Coin className="coin"/><Coin className="coin"/></div>}<h2>Tempo esgotado!</h2><p>{cleanNick}, você juntou</p><div className="final-total">{formatNumber(session.score)} moedas</div><div className="final-stats"><span><strong>{session.correct}</strong> acertos</span><span><strong>{session.wrong}</strong> erros</span><span><strong>{session.bestStreak}</strong> maior sequência</span></div>{place!==null&&<p className="final-place">{place===1?'🏆 Novo recorde! ':''}{place}º lugar no ranking {diffLabel(difficulty)} · {duration}s</p>}<div className="final-actions"><Button variant="gold" onClick={newMatch}><RotateCcw/>Nova partida</Button><Button variant="wood" onClick={verRanking}><Trophy/>Ver ranking</Button></div></div>:<><div className="round-label">⚓ {cleanNick} · {diffLabel(difficulty)} · {duration}s</div><div className={`timer ${secs<=5?'urgent':''}`} role="timer" aria-label={`Tempo restante: ${secs} segundos`}><Timer size={16}/><div className="timer-track"><div className="timer-fill" style={{width:`${Math.max(0,Math.min(100,timeLeft/(duration*1000)*100))}%`}}/></div><span>{secs}s</span></div><h2>{title}</h2><div className="term-row">{question?.terms.slice(0,question.kind==='ratio'?4:5).map((term,i)=><div key={i} className={`term ${i===question.hidden?'hidden-term':''}`}><span>{i===question.hidden?'?':formatNumber(term)}</span></div>)}</div><div className="answer-row">{question?.options.map((value,i)=><Button key={`${question.signature}-${value}`} variant="answer" disabled={selected!==null} data-result={selected!==null?(value===question.answer?'correct':value===selected?'wrong':undefined):undefined} aria-label={`Resposta ${formatNumber(value)}`} onClick={()=>respond(value)}><span className="answer-letter">{['A','B','C'][i]}</span>{formatNumber(value)}</Button>)}</div><p className={`quick-feedback ${selected!==null&&gain?(gain.ok?'ok':'bad'):''}`} aria-live="polite">{selected!==null&&gain?gain.text:'\u00A0'}</p></>}</section></div><aside className="side-panel" aria-label="Seu tesouro"><div className="bank-plaque"><div className="small-label">Suas moedas</div><div className="bank-total"><Coin className="coin"/><span>{formatNumber(session.score)}</span></div><p className="goal-label">em {duration} segundos · {diffLabel(difficulty)}</p><div className="stats-row"><span>Acertos <strong>{session.correct}</strong></span><span>Erros <strong>{session.wrong}</strong></span></div></div><div className="pot-zone"><div className="small-label">Sequência de acertos</div><Chest className="chest" open={session.streak>0}/>{playing&&selected!==null&&gain?.ok&&<div className="flying-coins" key={session.correct}><Coin className="coin"/><Coin className="coin"/><Coin className="coin"/></div>}<div className="pot-value" aria-live="polite"><Flame className="inline" size={22}/> {session.streak} <span className="text-base">seguidos</span></div><div className="next-prize">Próximo prêmio <strong>+{formatNumber(rewardFor(session.streak))}</strong></div><p className="safety-note">Errou? A sequência volta ao 1 e você perde {PENALTY_SECONDS} s.</p></div></aside></div>;
}
