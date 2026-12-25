import {C,E,K,S,A,RN,bad,summary,txt} from './lib.mjs';
// a column with one cell only (at the top)
const rows=['*.*.*.*.*.*.','*.*.*.*.*.##','*.*.*.*.*.##','*.*.*.*.*.##','*l*.*.*l*.##'];
let lit=0,lostBy=0,games=0;let ex;
for(let seed=1;seed<=300;seed++){const L=E.loadLevel({rows,colors:5,seed,goals:{lanterns:10},moves:40}),rng=RN.makeRng(seed);let st=E.initialState(L);games++;let hot=-1;
 while(!E.isWon(L,st)&&!E.isLost(L,st)){const r=E.play(L,st,RN.pick(rng,E.movesOf(L,st)));const l=r.steps.flatMap(s=>s.lit).find(x=>x.at===5);if(l)lit++;if(r.state.escaped&&r.steps.some(s=>s.away.includes(5))&&hot===st.moves){lostBy++;ex??={seed,move:r.state.moves};}if(l)hot=r.state.moves;st=r.state;}}
console.log({games,litInOneCellColumn:lit,lostOnTheVeryNextMove:lostBy,ex});
const c=K.checkLevel({rows,colors:5,seed:1,goals:{lanterns:10}});console.log(c.status,c.moves,c.tier,c.par);
// goals that cannot be lit
for(const [name,r] of Object.entries({bottomStones:['*.*.*.*.','*.*.*.*.','*l*.*.*.','S3S3S3S3'],bottomGaps:['*.*.*.*.*.','*.*.*.*.*.','*.*l*.*.*.','##########'],bottomChains:['*.*.*.*.*.','*.*.*.*.*.','*l*.*.*.*.','*y*y*y*y*y'],prisms:['*.*.*.','*.*l*.','P.P.P.']})){const t=Date.now(),c=K.checkLevel({rows:r,colors:5,seed:3,goals:{lanterns:40}});console.log(name,c.status,c.moves,Date.now()-t+'ms');}
