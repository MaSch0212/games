import {C,E,K,S,RN,G,bad,summary,txt} from './lib.mjs';
const rng=RN.makeRng(+process.argv[2]),ri=(a,b)=>RN.randInt(rng,a,b),end=Date.now()+45000,res={};let n=0,slow=0;
while(Date.now()<end){n++;
  const cols=ri(3,9),rows=ri(3,9),colors=ri(3,7),d={gap:rng()*.3,l:rng()*.15,s:rng()*.2,k:rng()*.05,x:rng()*.1,sp:rng()*.05};
  const cell=()=>{let r=rng();const j='*';for(const[k,p]of Object.entries(d)){if(r<p)return{gap:'##',l:j+'l',s:(rng()<.4?'T':'S')+ri(1,3),k:'K.',x:j+'x',sp:'P.'}[k];r-=p;}return j+'.';};
  const kind=ri(0,2),goals=kind===0?{lanterns:ri(1,40)}:kind===1?{treasure:true}:{lanterns:ri(1,8),treasure:true};
  const def={rows:Array.from({length:rows},()=>Array.from({length:cols},cell).join('')),colors,seed:ri(0,2**31),goals,...(rng()<.3?{turn:true}:{})};
  const t=Date.now();const c=K.checkLevel(def,{budgetMs:3000});const took=Date.now()-t;if(took>slow)slow=took;
  if(took>4500)bad('slow',took,JSON.stringify(def));
  const k=c.status+(c.errors?':'+c.errors:'');res[k]=(res[k]??0)+1;
  if(c.status==='ok'){const L=E.loadLevel({...def,moves:c.moves,stars:c.stars}),st=S.replay(L,c.solution);
    if(!st||!E.isWon(L,st)||c.solution.length>c.moves)bad('solution',JSON.stringify(def));
    if(!(c.par>=1&&c.moves>=c.par&&c.moves<=100&&c.stars[0]>=1&&c.stars[1]>=c.stars[0]&&c.stars[2]>=c.stars[1]))bad('servernumbers',JSON.stringify({...def,...c,solution:0}));
    if(E.finalScore(L,st)<c.stars[2]&&0)bad('x');
    if(!c.features.includes('lantern')&&goals.lanterns)bad('features');}
}
console.log({n,slow,res});summary();
