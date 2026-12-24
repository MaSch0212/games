// Makes one page with every text of Hive's help, tips and notes, English and German side by side, each row numbered
// (C12), for a read-through by the owner (docs/hive-difficulty.md, the texts):
//   node --experimental-strip-types tools/hive/texts.mjs <out.html>
// The texts come from web/src/hive/strings.ts; those of the warning before a level with much that is new
// (shared/MuchNew.tsx) and of the What's new entry (shared/news.ts) are copied in below: bring them along when they change.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), out = process.argv[2];
if (!out) { console.error('usage: node --experimental-strip-types tools/hive/texts.mjs <out.html>'); process.exit(1); }
const at = (p) => pathToFileURL(`${repo}/${p}`).href;
const { STRINGS } = await import(at('web/src/hive/strings.ts'));
const { GUIDE_ALL, GUIDE_TIER } = await import(at('web/src/hive/game/guide-scenes.js'));
const { VARIANTS } = await import(at('web/src/hive/core/tips.js'));
const en = STRINGS.en, de = STRINGS.de;
const TIERS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sections = [];
let section = null;
const open = (letter, title, note) => { section = { letter, title, note, groups: [] }; sections.push(section); };
const group = (title, note) => { section.groups.push({ title, note, rows: [] }); };
let used = new Set();
/** A row from a key of strings.ts. */
const row = (key, where) => {
  if (!(key in en)) throw new Error('no such text: ' + key);
  used.add(key);
  section.groups.at(-1).rows.push({ where, en: en[key], de: de[key] });
};
/** A row whose text lives elsewhere in the app. */
const own = (where, e, d) => section.groups.at(-1).rows.push({ where, en: e, de: d });

// A. the first level
open('A', 'How to play', 'The cards of the first level, and of Help, "How to play".');
group('Basics');
/** A card's sentences, step by step. */
const steps = (id) => { for (let i = 1; `scene.${id}.${i}` in en; i++) row(`scene.${id}.${i}`, `Step ${i}`); };
for (const id of ['count', 'mistake', 'win']) { row(`scene.${id}.title`, `${id}: title`); steps(id); }
group('Controls', 'Each card has a text for mouse and one for touch.');
for (const c of ['open', 'hint', 'view', 'pause']) { row(`ctl.${c}.title`, `${c}: title`); for (const k of ['mouse', 'more.mouse', 'touch', 'more.touch']) if (`ctl.${c}.${k}` in en) row(`ctl.${c}.${k}`, `${c}, ${k}`); }

// B. the kinds of clue
open('B', 'Kinds of clue', 'One card each, shown before the first level that has the clue, and in Help.');
for (const f of ['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch', 'total', 'oct', 'blocks']) {
  group(en[`feat.${f}.title`] + ' / ' + de[`feat.${f}.title`]);
  used.add(`feat.${f}.title`);
  steps(f);
  for (const k of Object.keys(en).filter((x) => x.startsWith(`feat.${f}.`) && x !== `feat.${f}.title`)) row(k, k.split('.').slice(2).join('.'));
}

group('Under the steps');
for (const k of Object.keys(en).filter((x) => x.startsWith('note.'))) row(k, k.split('.').slice(1).join('.'));

// C. the solving techniques
open('C', 'Solving techniques', 'Help, "Solving techniques": a worked example per variation, told step by step. Under each example, the line a tip shows for that variation: it says what to look for and leaves the working out to the player.');
for (const tech of GUIDE_ALL) {
  group(`${en[`tech.${tech}.name`]} / ${de[`tech.${tech}.name`]}`, tech === 'deep' ? en['guide.only'] + ': shown only once a level needs it.' : `From ${TIERS[GUIDE_TIER[tech] - 1]} on.`);
  used.add(`tech.${tech}.name`);
  row(`tech.${tech}.text`, 'What it is');
  if (`guide.any.${tech}` in en) row(`guide.any.${tech}`, 'Note');
  for (const v of VARIANTS[tech]) {
    row(`guide.${tech}.${v}`, `Example: title`);
    for (let i = 1; `guide.${tech}.${v}.${i}` in en; i++) row(`guide.${tech}.${v}.${i}`, `Step ${i}`);
    row(`tech.${tech}.tip.${v}`, 'Tip line');
  }
}
group('Around the examples');
for (const k of ['guide.any', 'guide.rest', 'guide.from', 'guide.only', 'guide.more1', 'guide.moreN', 'guide.how', 'guide.replay']) row(k, k.split('.')[1]);

// D. tips and mistakes in a level
open('D', 'Notes in a level', 'The note over the board after a tip or a mistake.');
group('Tips');
row('tip.several.name', 'Several caps: title'); row('tip.several.tip', 'Several caps: line');
row('tip.dead', 'Nothing follows'); row('tip.from', 'Which clues');
for (const k of Object.keys(en).filter((x) => x.startsWith('tip.kind.'))) row(k, 'Kind of clue in "Rimmed in violet"');
for (const k of ['tipHeld', 'tipNext', 'tipFull', 'tipHide']) row(k, 'Tip button');
group('Mistakes');
for (const k of Object.keys(en).filter((x) => x.startsWith('wrong.'))) row(k, k.split('.').slice(1).join('.'));

// E. new dialogs and labels
open('E', 'New dialogs and labels', 'Texts that came with the difficulty work.');
group('Before a level with much that is new (daily, holiday, Endless, shared)');
own('Title', 'Much is new here', 'Hier ist vieles neu');
own('Text', 'This level uses {what} you have not met yet.', 'Dieses Level nutzt {what}, die du noch nicht kennst.');
for (const k of ['much.clues1', 'much.cluesN', 'much.techs1', 'much.techsN', 'much.and']) row(k, 'What: ' + k.split('.')[1]);
own('Hint', 'The campaign introduces them one at a time. Play it first to learn them step by step.', 'Die Kampagne führt sie nacheinander ein. Spiele sie zuerst, um alles Schritt für Schritt zu lernen.');
own('Buttons', 'To the campaign · Play anyway', 'Zur Kampagne · Trotzdem spielen');
group('Campaign overview');
row('lesson', 'A lesson tile (tooltip)'); row('lessonsEnd', 'The line after the introduction');
group('Endless and its Options');
row('label.extreme', 'Difficulty'); row('extremeHint', 'In Options, when the difficulty reaches Extreme');
for (const k of ['size.small', 'size.medium', 'size.large', 'size.huge']) row(k, 'Size');
row('linesAlong', 'Under a pick of line runs without line clues'); row('linesNeeded', 'With line clues taken out');
group('Challenges, Legacy');
row('viewLegacy', 'View'); row('legacyIntro', 'Intro'); row('legacy.campaign', 'Part'); row('legacy.daily', 'Part'); row('legacy.holiday', 'Part');
row('legacyPick', 'Pick'); row('legacyAll', 'Pick'); row('legacyWon', 'Count'); row('label.unfair', 'Mark'); row('legacyKind', 'Level page');
group('What\'s new, for players who have played Hive');
own('Title', 'Hive: a refined difficulty and a fresh start', 'Hive: feinere Schwierigkeit und ein Neuanfang');
own('Text', "Hive's difficulty has been reworked: an Easy level is easy now, and the levels get harder step by step. The tutorials are new, and the solving techniques are taught one at a time.", 'Die Schwierigkeit von Hive ist überarbeitet: Ein leichtes Level ist jetzt leicht, und die Level werden Schritt für Schritt schwerer. Die Anleitungen sind neu, und die Lösungstechniken werden eine nach der anderen erklärt.');
own('Point 1', 'A new campaign that starts with small lessons', 'Eine neue Kampagne, die mit kleinen Lektionen beginnt');
own('Point 2', "Every level was made anew: the campaign, the daily challenges and the holiday levels start from zero, and so do Hive's points on the leaderboard", 'Alle Level sind neu gemacht: Die Kampagne, die täglichen Herausforderungen und die Feiertagslevel beginnen bei null, und mit ihnen die Punkte von Hive in der Bestenliste');
own('Point 3', "Your old levels and results are kept: find them under Challenges, Legacy, with a Legacy board of their own on Hive's leaderboard", 'Deine alten Level und Ergebnisse bleiben: Du findest sie unter Herausforderungen, Legacy, mit einer eigenen Legacy-Liste in der Bestenliste von Hive');
own('Checkbox', 'Show me the tutorials again', 'Zeig mir die Anleitungen noch einmal');
own('Under the checkbox', 'What you have already seen about clues and techniques comes up again where a level needs it.', 'Was du zu Hinweisen und Techniken schon gesehen hast, erscheint wieder dort, wo ein Level es braucht.');

// number the rows per section
let total = 0;
for (const s of sections) { let n = 0; for (const g of s.groups) for (const r of g.rows) { r.id = s.letter + ++n; total++; } }

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hive texts to read</title>
<meta name="claude:search" content="Every text of the game Hive's help, tips and notes in one list for proofreading, English and German side by side. Rows are numbered by section, such as C12, so a reader can name the ones that are unclear. A plain reading page with a section index and a filter box.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet">
<style>
/* layout: one reading column; each text a row of id, place, English, German (stacked on a phone) */
:root {
  --bg: #f6f3ec; --panel: #fffdf8; --ink: #2a2418; --muted: #736a58; --line: #e2dccd; --accent: #a8650a; --mark: #fbe6b8;
  --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif; --body: "Source Sans 3", "Segoe UI", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #17140e; --panel: #1f1b13; --ink: #efe8d8; --muted: #a89d86; --line: #353023; --accent: #f0b445; --mark: #4a3a12; color-scheme: dark; } }
:root[data-theme="dark"] { --bg: #17140e; --panel: #1f1b13; --ink: #efe8d8; --muted: #a89d86; --line: #353023; --accent: #f0b445; --mark: #4a3a12; color-scheme: dark; }
* { box-sizing: border-box; }
html { scroll-padding-top: 4.5rem; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 400 1rem/1.5 var(--body); }
main { max-width: 68rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; display: grid; gap: 2rem; }
h1, h2, h3 { font-family: var(--display); text-wrap: balance; margin: 0; }
h1 { font-size: 2rem; line-height: 1.15; }
h2 { font-size: 1.4rem; display: flex; align-items: baseline; gap: 0.6rem; }
h2 b { color: var(--accent); }
h3 { font-size: 1.05rem; }
p { margin: 0; }
.lead { color: var(--muted); max-width: 62ch; margin-top: 0.5rem; }
.bar { position: sticky; top: 0; z-index: 2; background: var(--bg); border-bottom: 1px solid var(--line); }
.bar div { max-width: 68rem; margin: 0 auto; padding: 0.6rem 1rem; display: flex; flex-wrap: wrap; gap: 0.5rem 0.9rem; align-items: center; }
.bar a { color: var(--ink); text-decoration: none; font-weight: 600; white-space: nowrap; }
.bar a b { color: var(--accent); }
.bar a:hover, .bar a:focus-visible { text-decoration: underline; }
.bar input { margin-left: auto; min-width: 12rem; flex: 1 1 12rem; max-width: 20rem; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); border-radius: 0.5rem; padding: 0.35rem 0.6rem; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
section { display: grid; gap: 1rem; }
.note { color: var(--muted); max-width: 70ch; }
.group { background: var(--panel); border: 1px solid var(--line); border-radius: 0.75rem; overflow: hidden; }
.group header { padding: 0.7rem 1rem; border-bottom: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; align-items: baseline; }
.group header span { color: var(--muted); font-size: 0.9rem; }
.row { display: grid; grid-template-columns: 3.2rem 9rem 1fr 1fr; gap: 0.25rem 1rem; padding: 0.6rem 1rem; border-top: 1px solid var(--line); }
.row:first-of-type { border-top: 0; }
.row .id { font-family: var(--display); font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
.row .where { color: var(--muted); font-size: 0.9rem; }
.row p[lang="de"] { color: var(--ink); }
.row.title p { font-weight: 600; }
.row.tipline { background: color-mix(in srgb, var(--mark) 45%, transparent); }
.head { display: grid; grid-template-columns: 3.2rem 9rem 1fr 1fr; gap: 1rem; padding: 0.35rem 1rem; font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); border-bottom: 1px solid var(--line); }
[hidden] { display: none !important; }
#none { color: var(--muted); }
@media (max-width: 720px) {
  .row { grid-template-columns: 3rem 1fr; }
  .row .where { grid-column: 2; }
  .row p { grid-column: 1 / -1; }
  .row p[lang="de"] { color: var(--muted); }
  .head { display: none; }
}
</style>
</head>
<body>
<nav class="bar" aria-label="Sections"><div>
${sections.map((s) => `<a href="#${s.letter.toLowerCase()}"><b>${s.letter}</b> ${esc(s.title)}</a>`).join('\n')}
<input id="filter" type="search" placeholder="Filter, e.g. C12 or honey" aria-label="Filter the texts">
</div></nav>
<main>
<header>
<h1>Hive texts to read</h1>
<p class="lead">${total} texts of Hive's help, tips and notes, English beside German, grouped as the game shows them. Each row has a number: name the ones that are unclear or wrong (for example "C12: the second sentence") and they get fixed. Words in curly braces such as {n} are filled in by the game. The highlighted rows are the lines a tip shows.</p>
</header>
${sections.map((s) => `<section id="${s.letter.toLowerCase()}">
<h2><b>${s.letter}</b> ${esc(s.title)}</h2>
<p class="note">${esc(s.note)}</p>
${s.groups.map((g) => `<div class="group">
<header><h3>${esc(g.title)}</h3>${g.note ? `<span>${esc(g.note)}</span>` : ''}</header>
<div class="head"><span>No.</span><span>Where</span><span>English</span><span>Deutsch</span></div>
${g.rows.map((r) => `<div class="row${r.where === 'Example: title' ? ' title' : ''}${r.where === 'Tip line' ? ' tipline' : ''}" id="${r.id.toLowerCase()}-row"><span class="id">${r.id}</span><span class="where">${esc(r.where)}</span><p lang="en">${esc(r.en)}</p><p lang="de">${esc(r.de)}</p></div>`).join('\n')}
</div>`).join('\n')}
</section>`).join('\n')}
<p id="none" hidden>No text matches the filter.</p>
</main>
<script>
// the filter: rows whose number or text holds what was typed; groups and sections without a row are hidden
const input = document.getElementById('filter');
const apply = () => {
  const q = input.value.trim().toLowerCase();
  let any = false;
  for (const g of document.querySelectorAll('.group')) {
    let shown = 0;
    for (const r of g.querySelectorAll('.row')) {
      const hit = !q || r.textContent.toLowerCase().includes(q);
      r.hidden = !hit;
      if (hit) shown++;
    }
    g.hidden = !shown;
    if (shown) any = true;
  }
  for (const s of document.querySelectorAll('main section')) s.hidden = ![...s.querySelectorAll('.group')].some((g) => !g.hidden);
  document.getElementById('none').hidden = any;
};
input.addEventListener('input', apply);
</script>
</body>
</html>
`;
writeFileSync(out, html);
console.log(total, 'texts,', sections.map((s) => s.letter + ' ' + s.groups.reduce((a, g) => a + g.rows.length, 0)).join(', '), '·', Math.round(html.length / 1024), 'KB');
