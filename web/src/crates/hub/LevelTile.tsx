import { A } from '@solidjs/router';
import { Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';

export function LevelTile(props: { level: LevelDef; number: number; href: string; locked?: boolean; current?: boolean }) {
  const stars = () => save.starsOf(props.level);
  return (
    <Show
      when={!props.locked}
      fallback={
        <button type="button" class="lvl" data-tier={props.level.tier} disabled aria-label={t('levelLocked', { n: props.number })}>
          <span>{props.number}</span><Icon name="lock" />
        </button>
      }
    >
      <A class="lvl" classList={{ done: stars() > 0, current: props.current }} data-tier={props.level.tier} href={props.href}
        title={[save.flawless(props.level.id) && t('flawless'), save.optimal(props.level.id) && t('optimal'), save.assisted(props.level.id) && t('assisted')].filter(Boolean).join(', ') || undefined}>
        <span>{props.number}</span>
        <span class="stars"><Stars n={stars()} assisted={save.assisted(props.level.id)} /></span>
        <span class="pips" title={tr('label.', props.level.label)}><Pips tier={props.level.tier} /></span>
        <Badges flawless={save.flawless(props.level.id)} optimal={save.optimal(props.level.id)} />
        <Show when={save.assisted(props.level.id)}><TipMark /></Show>
      </A>
    </Show>
  );
}
