// Dev only (App.tsx routes it when import.meta.env.DEV): the test pack, levels made by tools/hive/pack.mjs to judge
// the generator's difficulty by playing. /hive/try lists them with the player's result and a verdict to give on each
// (kept on this device, copied out with "Copy results"); /hive/try/<n> plays one.
import { A, useNavigate, useParams } from '@solidjs/router';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { BackButton } from '../../shared/page/BackButton';
import { usePageClass } from '../../shared/page';
import { TIERS } from '../core/classify.js';
import { Game } from '../game/Game';
import { t } from '../i18n';
import type { HiveLevel } from '../levels';
import { clock } from '../clock';
import { save } from '../state/save';
import pack from './pack.json';

type PackLevel = Omit<HiveLevel, 'label'> & { features: string[]; hex: number[]; seed: number; grades: number[]; off: number };
const LEVELS = (pack as unknown as PackLevel[]).map((l) => ({ ...l, label: TIERS[l.tier - 1] })) as (HiveLevel & PackLevel)[];
const TILING = { hex: 'Hexagons', oct: 'Octagons', blocks: 'Blocks' };
const VERDICTS = [['easy', 'Too easy'], ['fits', 'Fits'], ['hard', 'Too hard'], ['unfair', 'Unfair']] as const;

/** The verdicts and notes given, by level id. */
const KEY = 'games.hive.pack';
type Notes = Record<string, { verdict?: string; note?: string }>;
const read = (): Notes => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const [notes, setNotes] = createSignal<Notes>(read());
function note(id: string, change: { verdict?: string; note?: string }) {
  const next = { ...notes(), [id]: { ...notes()[id], ...change } };
  setNotes(next);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage off */ }
}

/**
 * The seconds a step of each grade took in this pack's levels (Game's reveal log): per solver step the longest wait
 * before one of its cells (the thinking; its other cells follow at once), steps a tip pointed at left out.
 */
function paceByGrade() {
  try {
    const log = JSON.parse(localStorage.getItem('games.hive.timelog') || '[]') as { level: string; ms: number; step?: number; grade?: number; tipped?: boolean }[];
    const ids = new Set(LEVELS.map((l) => l.id)), steps = new Map<string, { grade: number; ms: number; tipped: boolean }>();
    for (const e of log) {
      if (!ids.has(e.level) || !e.grade || e.step == null || e.step < 0 || e.ms >= 300000) continue;
      const key = `${e.level}|${e.step}`, s = steps.get(key) ?? { grade: e.grade, ms: 0, tipped: false };
      s.ms = Math.max(s.ms, e.ms);
      s.tipped ||= !!e.tipped;
      steps.set(key, s);
    }
    const by: number[][] = [[], [], [], [], [], [], []];
    for (const s of steps.values()) if (!s.tipped) by[s.grade].push(s.ms / 1000);
    return by.map((v, g) => (v.length ? `grade ${g}: ${v.length} steps, median ${v.sort((a, b) => a - b)[v.length >> 1].toFixed(1)} s` : '')).filter(Boolean);
  } catch { return []; }
}

function results() {
  const rows = LEVELS.map((l, i) => {
    const n = notes()[l.id] ?? {}, best = save.best(l.id), time = save.bestTime(l.id);
    return [`${i + 1}`, TIERS[l.tier - 1], l.tiling ?? 'hex', l.hex.join('x'), l.features.join('+'), `steps ${l.grades.join('/')}`,
      best == null ? 'not played' : `${best} mistakes${save.assisted(l.id) ? ' (tip)' : ''}${time != null ? `, ${clock(time)}` : ''} of ${clock(l.par)}`,
      n.verdict ?? '-', n.note ?? ''].join(' | ');
  });
  return ['Hive test pack, round 4: level | tier | cells | size | clues | steps of grade 2/3/4/5 | result | verdict | note', ...rows, '', ...paceByGrade()].join('\n');
}

function List() {
  usePageClass('hub', 'Hive test pack');
  const [copied, setCopied] = createSignal(false);
  const copy = () => void navigator.clipboard.writeText(results()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  return (
    <div style={{ 'max-width': '1100px', margin: '0 auto', padding: '12px' }}>
      <header style={{ display: 'flex', gap: '12px', 'align-items': 'center', 'flex-wrap': 'wrap' }}>
        <BackButton href="/hive" label="Hive" />
        <h1 style={{ margin: 0 }}>Test pack</h1>
        <button type="button" onClick={copy}>{copied() ? 'Copied' : 'Copy results'}</button>
      </header>
      <p>Round 4: round 3's 30 levels, with the honey left counted against three clues now Master work alone. 25 levels are the same as in round 3; 9, 11, 19, 20 and 21 are new. No level asks for a trial. Three clues of three kinds, or with two line clues among them, are Master work; on octagons and blocks any three clues are. Harder steps never come right after one another. Steps: how often the level asks for more than one clue, by grade (2 two clues one inside the other, 3 two that overlap, 4 three clues that are easy to hold together or a wider view, 5 three clues that are hard to hold together or the widest view). Give each level a verdict after playing it; verdicts, notes and results are kept in this browser. "Copy results" puts everything on the clipboard as text.</p>
      <style>{'.pack-list td, .pack-list th { padding: 4px 8px; } .pack-list .nw { white-space: nowrap; }'}</style>
      <table class="pack-list" style={{ width: '100%', 'border-collapse': 'collapse', 'font-size': '14px' }}>
        <thead><tr style={{ 'text-align': 'left' }}><th>#</th><th>Tier</th><th>Cells</th><th>Size</th><th>Clues</th><th>Steps 2/3/4/5</th><th>Your result</th><th>Verdict</th><th>Note</th></tr></thead>
        <tbody>
          <For each={LEVELS}>
            {(l, i) => {
              const best = () => save.best(l.id), time = () => save.bestTime(l.id);
              return (
                <tr style={{ 'border-top': '1px solid #8884' }}>
                  <td><A href={`/hive/try/${i() + 1}`}><b>{i() + 1}</b></A></td>
                  <td><A href={`/hive/try/${i() + 1}`}>{t('label.' + l.label)}</A></td>
                  <td>{TILING[l.tiling ?? 'hex']}</td>
                  <td class="nw">{l.hex.join(' × ')}</td>
                  <td>{l.features.length === 9 ? 'all' : l.features.filter((f) => f !== 'count').join(', ') || 'counts'}</td>
                  <td class="nw">{l.grades.join(' / ')}</td>
                  <td class="nw">
                    <Show when={best() != null} fallback="–">
                      {best()} ✗{save.assisted(l.id) ? ' (tip)' : ''}<Show when={time() != null}> · {clock(time()!)}</Show> / {clock(l.par)}
                    </Show>
                  </td>
                  <td style={{ 'white-space': 'nowrap' }}>
                    <For each={VERDICTS}>
                      {([id, label]) => (
                        <button type="button" aria-pressed={notes()[l.id]?.verdict === id} onClick={() => note(l.id, { verdict: notes()[l.id]?.verdict === id ? undefined : id })}
                          style={{ padding: '2px 6px', 'margin-right': '2px', 'font-size': '12px', 'min-height': '0', opacity: notes()[l.id]?.verdict === id ? 1 : 0.5, 'font-weight': notes()[l.id]?.verdict === id ? 700 : 400 }}>{label}</button>
                      )}
                    </For>
                  </td>
                  <td><input type="text" value={notes()[l.id]?.note ?? ''} onChange={(e) => note(l.id, { note: e.currentTarget.value })} style={{ width: '100%', 'min-width': '120px' }} /></td>
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function Play(props: { n: number }) {
  usePageClass('game', t('title'));
  const navigate = useNavigate();
  const def = createMemo(() => LEVELS[props.n - 1] ?? null);
  return (
    <Show when={def()} keyed fallback={<>{queueMicrotask(() => navigate('/hive/try', { replace: true }))}</>}>
      {(d) => (
        <Game def={d} kind={`Pack · ${TILING[d.tiling ?? 'hex']}`} num={`${props.n} / ${LEVELS.length}`} back={{ href: '/hive/try', label: 'Test pack' }}
          onNext={() => navigate(`/hive/try/${(props.n % LEVELS.length) + 1}`)} nextLabel="Next in pack" />
      )}
    </Show>
  );
}

export default function TryPage() {
  const params = useParams();
  return <>{params.n ? <Play n={Number(params.n)} /> : <List />}</>;
}
