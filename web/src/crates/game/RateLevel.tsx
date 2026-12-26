// Optional five stars after solving a level. The vote stays visible on a replay.
import { createSignal, For } from 'solid-js';
import { iconHref } from '../../shared/Icon';
import { t } from '../i18n';
import { rate, ratingOf } from '../state/ratings';
import type { LevelDef } from '../state/types';

export function RateLevel(props: { level: LevelDef }) {
  const [vote, setVote] = createSignal(ratingOf(props.level.id));
  const give = (stars: number) => {
    rate(props.level, stars);
    setVote(stars);
  };
  return (
    <div class="crates-rate" role="group" aria-label={t('rate.title')}>
      <div aria-live="polite">{t(vote() ? 'rate.thanks' : 'rate.title')}</div>
      <div class="crates-rate-stars">
        <For each={[1, 2, 3, 4, 5]}>
          {(n) => (
            <button type="button" classList={{ on: n <= vote() }} disabled={vote() > 0} data-sfx="choose" aria-pressed={n === vote()}
              aria-label={t('rate.give', { n })} onClick={() => give(n)}>
              <svg aria-hidden="true"><use href={iconHref('star')} /></svg>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
