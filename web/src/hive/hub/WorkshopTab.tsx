// The "Workshop" tab, as Bubbles': the player's own levels (to edit, play and share) and the levels other players
// shared, with the overview's filter.
import { A, useNavigate } from '@solidjs/router';
import { createEffect, For, onMount, Show } from 'solid-js';
import { signedIn, signInEnabled } from '../../shared/account';
import { Icon } from '../../shared/Icon';
import { filterText, type createLevelFilters } from '../../shared/LevelFilters';
import { TIERS } from '../core/classify.js';
import { combPicture, type PictureLevel } from '../editor/picture';
import { t } from '../i18n';
import type { HiveLevel } from '../levels';
import { Badges, clock, Pips, Stars, TipMark } from '../Stars';
import { check, stored } from '../state/checker';
import { mine, playable, type MyHiveLevel } from '../state/mine';
import { save } from '../state/save';
import { refreshShared, sharedDef, sharedLevels, sharedState } from '../state/shared';

function Result(props: { def: HiveLevel }) {
  return (
    <Show when={save.isDone(props.def)}>
      <span class="stars small"><Stars n={save.starsOf(props.def)} assisted={save.assisted(props.def.id)} /></span>
      <Badges flawless={save.flawless(props.def.id)} swift={save.swift(props.def.id)} />
      <Show when={save.assisted(props.def.id)}><TipMark /></Show>
    </Show>
  );
}

const Picture = (props: { level: PictureLevel }) => {
  const src = () => combPicture(props.level, 160);
  return <div class="ws-card-pic">{src() ? <img src={src()} alt="" draggable={false} /> : null}</div>;
};

const Chip = (props: { tier: number }) => (
  <span class="chip" data-tier={props.tier}>{t('label.' + TIERS[props.tier - 1])} <span class="pips"><Pips tier={props.tier} /></span></span>
);

function MyCard(props: { level: MyHiveLevel }) {
  const def = () => playable(props.level);
  const state = () => {
    const c = props.level.check;
    if (!c) return t('st.checking');
    if (c.status === 'ok') return t('par', { t: clock(c.par) });
    return t('st.' + c.status);
  };
  function remove(e: MouseEvent) {
    e.preventDefault();
    if (window.confirm(t('deleteConfirm', { name: props.level.name }))) mine.remove(props.level.id);
  }
  return (
    <div class="ws-card" data-tier={def()?.tier}>
      <A class="ws-card-main" href={`/hive/editor/${props.level.id}`} aria-label={`${props.level.name}: ${t('edit')}`}>
        <Picture level={props.level} />
        <div class="ws-card-body">
          <div class="ws-card-title">{props.level.name}</div>
          <div class="ws-card-meta">
            <span class="tag" classList={{ shared: !!props.level.publishedAt }}>{props.level.publishedAt ? t('st.shared') : t('st.draft')}</span>
            <Show when={def()}>{(d) => <Chip tier={d().tier} />}</Show>
          </div>
          <div class="ws-card-meta muted"><span classList={{ bad: !!props.level.check && props.level.check.status !== 'ok' }}>{state()}</span> <Show when={def()}>{(d) => <Result def={d()} />}</Show></div>
        </div>
      </A>
      <div class="ws-card-actions">
        <Show when={def()}>
          <A class="ws-card-btn" href={`/hive/mine/${props.level.id}`} aria-label={`${props.level.name}: ${t('play')}`} title={t('play')}><Icon name="play" /></A>
        </Show>
        <A class="ws-card-btn" href={`/hive/editor/${props.level.id}`} aria-label={`${props.level.name}: ${t('edit')}`} title={t('edit')}><Icon name="pencil" /></A>
        <Show when={!props.level.publishedAt}>
          <button type="button" class="ws-card-btn" aria-label={`${props.level.name}: ${t('deleteLevel')}`} title={t('deleteLevel')} onClick={remove}><Icon name="trash-2" /></button>
        </Show>
      </div>
    </div>
  );
}

export function WorkshopTab(props: { filters: ReturnType<typeof createLevelFilters<HiveLevel>> }) {
  const navigate = useNavigate();
  onMount(() => void refreshShared());
  // levels saved before their check was done (the editor was left too soon) are checked here
  createEffect(() => {
    for (const l of mine.list()) {
      if (l.check || l.publishedAt) continue;
      // the whole layout: patches and the tiling change what the level is
      const lv = { w: l.w, h: l.h, rows: l.rows, marks: l.marks, lines: l.lines, ...(l.patches ? { patches: l.patches } : {}), ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: l.blocks } : {}) };
      void check(lv).then((r) => { if (r) mine.setCheck(l.id, lv, stored(r)); });
    }
  });
  const others = () => sharedLevels().filter((l) => !mine.owns(l.id)).map((l) => ({ level: l, def: sharedDef(l) }))
    .filter((x) => props.filters.passes(x.def));
  return (
    <>
      <p class="muted center">{t('workshopIntro')}</p>
      <div class="endless-bar">
        <button type="button" class="primary" onClick={() => navigate('/hive/editor')}><Icon name="plus" /> {t('newOwnLevel')}</button>
      </div>
      <Show when={signInEnabled() && !signedIn()}><p class="muted center small">{t('syncLevelsHint')}</p></Show>

      <h2 class="ws-head">{t('myLevels')}</h2>
      <Show when={mine.list().length} fallback={<p class="muted center">{t('mineEmpty')}</p>}>
        <div id="my-levels" class="ws-card-grid"><For each={mine.list()}>{(l) => <MyCard level={l} />}</For></div>
      </Show>

      <h2 class="ws-head">{t('sharedLevels')}</h2>
      <Show when={sharedState() === 'offline'}><p class="muted center small">{t('sharedOffline')}</p></Show>
      <Show when={others().length} fallback={
        <p class="muted center">{sharedState() === 'loading' || sharedState() === 'idle' ? t('sharedLoading') : props.filters.active() && sharedLevels().length ? filterText('noMatch') : t('sharedEmpty')}</p>
      }>
        <div id="shared-levels" class="ws-card-grid">
          <For each={others()}>
            {({ level, def }) => (
              <div class="ws-card" data-tier={def.tier}>
                <A class="ws-card-main" href={`/hive/shared/${level.id}`}>
                  <Picture level={level} />
                  <div class="ws-card-body">
                    <div class="ws-card-title">{level.name || t('untitled')}</div>
                    <div class="ws-card-meta muted">{t('byAuthor', { name: level.author || t('anonymous') })}</div>
                    <div class="ws-card-meta">
                      <Chip tier={def.tier} />
                      <Result def={def} />
                    </div>
                  </div>
                </A>
              </div>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}
