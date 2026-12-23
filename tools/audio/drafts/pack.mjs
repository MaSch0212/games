// node pack.mjs <rendered sets> web/public/audio/sfx page/sounds.js: the sounds of every set, and those in use now, for page/index.html
import {readFileSync as r,readdirSync,writeFileSync} from 'node:fs';
const [snd,app,out]=process.argv.slice(2),b=f=>r(f).toString('base64'),S={now:{}};
for(const [id,f] of Object.entries({tap:'tap',choose:'toggle',on:'toggle',off:'toggle',open:'open',close:'close',slide:'pickup',found:'found'}))S.now[id]=[b(`${app}/${f}.mp3`)];
for(const s of ['wood','bubbles','box']){S[s]={};for(const f of readdirSync(`${snd}/${s}`).sort())(S[s][f.replace(/(-\d)?\.mp3$/,'')]??=[]).push(b(`${snd}/${s}/${f}`))}
writeFileSync(out,'const SOUNDS='+JSON.stringify(S,null,1)+';\n');
for(const s in S)console.log(s,Object.entries(S[s]).map(([k,v])=>k+':'+v.length).join(' '));
