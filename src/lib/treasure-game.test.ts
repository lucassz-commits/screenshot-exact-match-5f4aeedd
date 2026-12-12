import { describe, expect, it } from 'vitest';
import { answerGame, bankGame, generateQuestion, GOAL, initialGame, INITIAL_LIVES, rewardFor, timeLimitFor, timeoutGame } from './treasure-game';
describe('Treasure rules',()=>{
 it('starts with zero bank, pot, streak and three lives',()=>{expect(initialGame).toMatchObject({bank:0,pot:0,streak:0,lives:3});expect(INITIAL_LIVES).toBe(3);});
 it('doubles consecutive rewards: 1, 2, 4, 8, 16',()=>{expect([0,1,2,3,4].map(rewardFor)).toEqual([1,2,4,8,16]);});
 it('nine correct answers accumulate 511 coins',()=>{let state={...initialGame};for(let i=0;i<9;i++)state=answerGame(state,true);expect(state.pot).toBe(511);expect(state.streak).toBe(9);});
 it('banking transfers all treasure and resets rewards',()=>{expect(bankGame({...initialGame,bank:10,pot:31,streak:5})).toMatchObject({bank:41,pot:0,streak:0,lives:3});});
 it('empty banking does not change state',()=>{expect(bankGame(initialGame)).toBe(initialGame);});
 it('an error removes one life and unbanked coins, preserving the bank',()=>{expect(answerGame({...initialGame,bank:31,pot:7,streak:3},false)).toMatchObject({bank:31,pot:0,streak:0,lives:2});});
 it('three errors end with zero lives',()=>{let state={...initialGame};for(let i=0;i<3;i++)state=answerGame(state,false);expect(state.lives).toBe(0);});
 it('victory requires 500 banked coins, not unbanked coins',()=>{expect(GOAL).toBe(500);expect({...initialGame,pot:511}.bank>=GOAL).toBe(false);expect(bankGame({...initialGame,pot:511}).bank>=GOAL).toBe(true);expect(bankGame({...initialGame,pot:499}).bank>=GOAL).toBe(false);});
 it('rounds 1 through 4 only use ratio 2 and next-term questions, first term 1 to 5',()=>{for(let round=1;round<=4;round++){for(const rng of [()=>0,()=>0.999]){const q=generateQuestion(round,rng);expect(q.ratio).toBe(2);expect(q.kind).toBe('next');expect(q.hidden).toBe(4);expect(q.terms[0]).toBe(rng()===0?1:5);}}});
 it('rounds 5 through 9 use the specified positive ratios and first terms 1 to 4',()=>{for(let round=5;round<=9;round++)for(let i=0;i<100;i++){const q=generateQuestion(round);expect([2,3,4,5,10]).toContain(q.ratio);expect([1,2,3,4]).toContain(q.terms[0]);}});
 it('round 10 enables negative and fractional ratios and integer fractional terms',()=>{const ratios=new Set<number>();for(let i=0;i<1000;i++){const q=generateQuestion(10);ratios.add(q.ratio);if(q.ratio===0.5){expect([16,32,48,64,80]).toContain(q.terms[0]);expect(q.terms.every(Number.isInteger)).toBe(true);}}expect([...ratios].sort()).toEqual([-2,-3,0.5,10,2,3,4,5].sort());});
 it('each question has exactly one correct and two distinct wrong options',()=>{for(let round=1;round<=30;round++)for(let i=0;i<30;i++){const q=generateQuestion(round);expect(q.options).toHaveLength(3);expect(new Set(q.options).size).toBe(3);expect(q.options.filter(n=>n===q.answer)).toHaveLength(1);expect(q.terms).toHaveLength(5);expect(q.answer).toBe(q.kind==='ratio'?q.ratio:q.terms[q.hidden??0]);}});
 it('time limit shrinks as the vault gets closer to 500 coins',()=>{expect([0,99,100,199,200,299,300,399,400,500].map(timeLimitFor)).toEqual([25,25,20,20,16,16,13,13,10,10]);});
 it('running out of time counts as an error: loses a life and the unbanked pot',()=>{expect(timeoutGame({...initialGame,bank:31,pot:7,streak:3})).toMatchObject({bank:31,pot:0,streak:0,lives:2});});
});
