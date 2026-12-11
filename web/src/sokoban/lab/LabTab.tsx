// TEMPORARY: the "AI lab" tab (data from tools/build-compare.mjs). Only the level tiles are shown; board preview and
// texts appear on hover or keyboard focus, on touch screens through the small info button of a tile.
import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import type { LevelFilters } from '../hub/Filters';
import { t, tr } from '../i18n';
import { Badge, Pips, Stars, TipMark } from '../Stars';
import { catalogVersion, loadLab } from '../state/levels';
import { save } from '../state/save';
import type { LabLevel, LabRating, LabSet } from '../state/types';
import { createTip } from './LabTip';
import { drawPreview } from './preview';

function LevelInfo(props: { set: LabSet; level: LabLevel; rating?: LabRating }) {
  const lv = props.level;
  const spec = props.set.specs?.[lv.n! - 1];
  const column = props.set.columns.find((c) => c.id === lv.model)?.label;
  return (
    <>
      <div class="lab-head">
        <b>{lv.name ?? `${column} #${lv.n}`}</b>
        <span class="chip" data-tier={lv.tier}>{lv.broken ? 'unsolvable' : <>{tr('label.', lv.label)} <span class="pips"><Pips tier={lv.tier} /></span></>}</span>
      </div>
      {drawPreview(lv.rows)}
      <Show when={spec}><div class="muted">{`${spec!.size} · ${spec!.feats} · wanted ${spec!.want}`}</div></Show>
      <Show when={!lv.broken}>
        <div class="muted">{[`${lv.par} moves`, `${lv.pushes} pushes`, `${lv.boxes} boxes`, `${lv.rows[0].length}×${lv.rows.length}`, ...lv.mech].join(' · ')}</div>
      </Show>
      <Show when={lv.idea}><div>{lv.idea}</div></Show>
      <div class="lab-rating">
        <Show when={props.rating} fallback={<span class="muted">Not rated yet</span>}><b>{props.rating!.score}/10 </b>{props.rating!.notes}</Show>
      </div>
    </>
  );
}

function RoundInfo(props: { set: LabSet }) {
  const of = (id: string) => props.set.levels.filter((l) => l.model === id);
  const average = (ls: LabLevel[]) => {
    const v = ls.map((l) => l.rating?.score).filter((x): x is number => x != null);
    return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '–';
  };
  const rows: [string, (c: { id: string; label: string }) => string | number][] = [
    ['', (c) => c.label],
    ['Levels', (c) => of(c.id).length],
    ['Solvable', (c) => of(c.id).filter((l) => !l.broken).length],
    ...(props.set.specs ? [['Rated as wanted', (c: { id: string }) => of(c.id).filter((l) => !l.broken && l.label === l.want).length] as [string, (c: { id: string }) => number]] : []),
    ['Rater score (average)', (c) => average(of(c.id))],
  ];
  return (
    <table class="lab-sum">
      <tbody>
        <For each={rows}>{([name, f]) => <tr><th>{name}</th><For each={props.set.columns}>{(c) => <td>{f(c)}</td>}</For></tr>}</For>
      </tbody>
    </table>
  );
}

export function LabTab(props: { filters: LevelFilters }) {
  const [lab] = createResource(catalogVersion, loadLab);
  const tip = createTip();
  const sets = () => (lab.error ? [] : lab()?.sets ?? []);
  const shownIn = (set: LabSet, column: string) => set.levels.filter((l) => l.model === column && props.filters.passes(l));
  const visible = () => sets().filter((s) => s.columns.some((c) => shownIn(s, c.id).length));

  const Tile = (p: { set: LabSet; level: LabLevel }) => {
    const lv = p.level;
    const info = () => <LevelInfo set={p.set} level={lv} rating={lv.rating} />;
    const stars = () => save.starsOf(lv);
    const inner = () => (
      <>
        <span>{lv.n}</span>
        <span class="stars"><Stars n={stars()} assisted={save.assisted(lv.id)} /></span>
        <span class="pips"><Pips tier={lv.tier} /></span>
        <Show when={save.flawless(lv.id)}><Badge /></Show>
        <Show when={save.assisted(lv.id)}><TipMark /></Show>
      </>
    );
    const label = `${lv.name ?? t('levelNo', { n: lv.n })}, ${tr('label.', lv.label)}`;
    return (
      <div class="lab-cell">
        <Show when={!lv.broken} fallback={<button type="button" class="lvl" data-tier={lv.tier} disabled aria-label={label}>{inner()}</button>}>
          <A class="lvl" classList={{ done: stars() > 0 }} data-tier={lv.tier} href={`/sokoban/lab/${lv.id}`} aria-label={label} aria-describedby="lab-tip" {...tip.hover(info)}>{inner()}</A>
        </Show>
        <button type="button" class="lab-more" aria-label={`Details for level ${lv.n}`} onClick={tip.tap(info)}><Icon name="info" /></button>
      </div>
    );
  };

  return (
    <>
      <p class="muted center">{t('labIntro')}</p>
      <div id="lab-list">
        <Show when={!lab.error} fallback={t('loadError', { msg: (lab.error as Error).message })}>
          <For each={visible()}>
            {(set) => {
              const results = () => <RoundInfo set={set} />;
              return (
                <section class="lab-set">
                  <h2>
                    {set.title}
                    <button type="button" class="lab-about" aria-label={`Results: ${set.title}`} {...tip.hover(results)} onClick={tip.tap(results)}><Icon name="info" /></button>
                  </h2>
                  <For each={set.columns}>
                    {(c) => (
                      <Show when={shownIn(set, c.id).length}>
                        <Show when={set.columns.length > 1}><h3>{c.label}</h3></Show>
                        <div class="level-grid"><For each={shownIn(set, c.id)}>{(lv) => <Tile set={set} level={lv} />}</For></div>
                      </Show>
                    )}
                  </For>
                </section>
              );
            }}
          </For>
        </Show>
      </div>
      <Show when={!lab.error && lab() && !visible().length}><p class="muted center">{t('noMatch')}</p></Show>
      <tip.View />
    </>
  );
}
