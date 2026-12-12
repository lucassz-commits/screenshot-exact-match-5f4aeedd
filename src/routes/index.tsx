import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Anchor, BookOpen, CircleHelp, Coins, Gamepad2, Skull, Timer, Trophy, ArrowRight, Music, Volume2, VolumeX } from 'lucide-react';
import type { Difficulty, Duration } from '@/lib/treasure-game';
import { Button } from '@/components/ui/button';
import { Game } from '@/components/treasure/game';
import { Lessons } from '@/components/treasure/lessons';
import { Ranking } from '@/components/treasure/ranking';
import { Coin, Pirate } from '@/components/treasure/art';
import { carregarPreferenciaMusica, carregarPreferenciaSom, definirMusicaLigada, definirSomLigado, iniciarAudio, somClique } from '@/lib/sons';
export const Route = createFileRoute('/')({
 head:()=>({meta:[{title:'Tesouro Dobrado | A aventura da progressão geométrica'},{name:'description',content:'Jogue, dobre suas moedas e descubra a matemática das progressões geométricas nesta aventura pirata.'},{property:'og:title',content:'Tesouro Dobrado | A aventura da progressão geométrica'},{property:'og:description',content:'Uma aventura pirata com desafios de PG, prêmios que dobram e explicações para a sala de aula.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:Index,
});
const rules = [
 {icon:Gamepad2,title:'1. Escolha seu desafio',text:'Digite seu apelido, escolha a dificuldade (Fácil, Médio ou Difícil) e o tempo da partida: 30, 60 ou 90 segundos.'},
 {icon:BookOpen,title:'2. Decifre a sequência',text:'Veja a progressão geométrica e descubra o termo que falta ou a sua razão. Responda rápido: o relógio não para!'},
 {icon:Coins,title:'3. Dobre seu prêmio',text:'Cada acerto seguido dobra o prêmio: 1, 2, 4, 8, 16, até 32 moedas por resposta. Quanto mais longe, maior o tesouro!'},
 {icon:Timer,title:'4. Cuidado com os erros',text:'Errou? A sequência de prêmios volta ao 1 e você perde 3 segundos do relógio.'},
 {icon:Trophy,title:'5. Suba no ranking',text:'Quando o tempo acabar, suas moedas entram no ranking da sua modalidade. Quem juntar mais fica no topo!'},
 {icon:Skull,title:'Uma dica de capitão',text:'PG é multiplicar, não somar! Confira a razão entre os termos para não cair nas pegadinhas.'},
];
function Index(){
 const [tab,setTab]=useState('Jogar');
 const [loading,setLoading]=useState(true);
 const [sfx,setSfx]=useState(true);
 const [music,setMusic]=useState(true);
 const [rankMod,setRankMod]=useState<{dificuldade:Difficulty;duracao:Duration}|undefined>(undefined);
 useEffect(()=>{setSfx(carregarPreferenciaSom());setMusic(carregarPreferenciaMusica());},[]);
 useEffect(()=>{const timer=setTimeout(()=>setLoading(false),2000);return()=>clearTimeout(timer);},[]);
 return <div className="app" onPointerDownCapture={iniciarAudio} onClickCapture={iniciarAudio} onTouchEndCapture={iniciarAudio} onKeyDownCapture={iniciarAudio}>{loading&&<div className="loading-screen" role="status" aria-label="Carregando a aventura"><div className="pirates"><Pirate/><Pirate flipped/></div><h2>Tesouro Dobrado</h2><div className="loading-track"><span/></div><p>Preparando a aventura…</p></div>}<header className="site-header"><a href="/" className="brand"><Coin className="brand-mark"/>Tesouro Dobrado</a><nav className="nav" role="tablist" aria-label="Abas da aventura">{[{name:'Jogar',icon:Gamepad2},{name:'Como jogar',icon:CircleHelp},{name:'Matemática',icon:BookOpen},{name:'Ranking',icon:Trophy}].map(({name,icon:Icon})=><Button key={name} id={`tab-${name}`} role="tab" variant="wood" aria-selected={tab===name} aria-controls={`panel-${name}`} onClick={()=>{somClique();setTab(name);}}><Icon/>{name}</Button>)}</nav><div className="sound-controls"><Button variant="wood" className="sound-toggle" aria-pressed={sfx} aria-label={sfx?'Desligar efeitos sonoros':'Ligar efeitos sonoros'} title="Efeitos sonoros" onClick={()=>{const v=!sfx;setSfx(v);definirSomLigado(v);if(v){iniciarAudio();somClique();}}}>{sfx?<Volume2/>:<VolumeX/>}</Button><Button variant="wood" className="sound-toggle" aria-pressed={music} aria-label={music?'Desligar música de fundo':'Ligar música de fundo'} title="Música de fundo" onClick={()=>{const v=!music;setMusic(v);definirMusicaLigada(v);}}><Music/></Button></div></header><main><div className="intro"><div className="eyebrow">Uma aventura de progressão geométrica</div><div className="ribbon"><h1>{tab==='Jogar'?'Tesouro Dobrado':tab==='Como jogar'?'A bordo, capitão!':tab==='Ranking'?'Os melhores piratas':'O mapa da matemática'}</h1></div><p>{tab==='Jogar'?'Decifre a sequência. Dobre o prêmio. Junte moedas antes do tempo acabar!':tab==='Como jogar'?'Prepare sua tripulação e junte o máximo de moedas no tempo.':tab==='Ranking'?'Quem junta mais moedas no tempo fica no topo.':'Por trás de cada tesouro, existe uma boa sequência.'}</p></div><div role="tabpanel" id="panel-Jogar" aria-labelledby="tab-Jogar" hidden={tab!=='Jogar'}><Game active={tab==='Jogar'&&!loading} onVerRanking={m=>{setRankMod(m);setTab('Ranking');}}/></div>{tab==='Como jogar'&&<section role="tabpanel" id="panel-Como jogar" aria-labelledby="tab-Como jogar" className="lesson-page"><div className="rules-grid">{rules.map(({icon:Icon,title,text})=><article className="rule" key={title}><div className="rule-icon"><Icon size={24}/></div><div><h2>{title}</h2><p>{text}</p></div></article>)}</div><div className="rules-start"><Button variant="gold" onClick={()=>{somClique();setTab('Jogar');}}>Vamos jogar!<ArrowRight/></Button></div></section>}{tab==='Matemática'&&<div role="tabpanel" id="panel-Matemática" aria-labelledby="tab-Matemática"><Lessons/></div>}{tab==='Ranking'&&<div role="tabpanel" id="panel-Ranking" aria-labelledby="tab-Ranking"><Ranking inicial={rankMod} onJogar={()=>setTab('Jogar')}/></div>}<footer className="site-footer"><Anchor/><span>Pequenos acertos. Grandes tesouros.</span><span>•</span><span>Aprenda PG jogando</span></footer></main></div>;
}
