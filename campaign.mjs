import {C,E,K,S,A,CP,bad,summary} from './lib.mjs';import {readFileSync} from 'node:fs';
const j=JSON.parse(readFileSync('/Users/marc/src/games/.claude/worktrees/laughing-noyce-183f71/server/internal/catalog/data/jewels.json'));const levels=j.levels??j;const slots=CP.campaignSlots();
console.log(levels.length,slots.length,new Set(levels.map(l=>l.id)).size);
levels.forEach((l,i)=>{const L=E.loadLevel(l),st=S.replay(L,l.solution);if(!st||!E.isWon(L,st)||l.solution.length>l.moves)bad('solution',l.id);if(l.tier!==slots[i].tier||l.features.join()!==slots[i].features.join())bad('slot',i,l.id,l.features,slots[i]);const e=K.levelErrors(l);if(e.length)bad('errors',l.id,e);if(E.finalScore(L,st)<l.stars[2])bad('sol<3stars(info)',l.id);});
summary();
