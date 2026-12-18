// The Zen and Rush tabs: what the mode is, the player's points or best time, play, and the leaderboard's first three.
import { useNavigate } from '@solidjs/router';
import { Show } from 'solid-js';
import { useCameFrom } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { TopThree } from '../../leaderboard/TopThree';
import { lang, t } from '../i18n';
import { arcade, clock } from '../state/arcade';

export function ArcadeTab(props: { mode: 'zen' | 'rush' }) {
  const navigate = useNavigate();
  const cameFrom = useCameFrom();
  const rush = () => props.mode === 'rush';
  const fmt = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
  return (
    <div class="arcade-tab">
      <p class="muted center">{t(rush() ? 'rushIntro' : 'zenIntro')}</p>
      <p class="muted center small">{t(rush() ? 'rushRules' : 'zenRules')}</p>
      <div class="arcade-score">
        <Show when={rush()} fallback={<><b>{fmt(arcade.zenTotal())}</b><span>{t('zenTotal')}</span></>}>
          <b>{arcade.rushBest() ? clock(arcade.rushBest()) : '–'}</b><span>{t('rushBest')}</span>
        </Show>
      </div>
      <div class="endless-bar">
        <button type="button" class="primary" onClick={() => navigate(`/bubbles/${props.mode}`)}>
          <Icon name="play" /> {rush() ? t('start') : arcade.zenBoard() ? t('continueBoard') : t('start')}
        </button>
        <button type="button" onClick={() => navigate(`/leaderboard#bubbles-${props.mode}`, { state: cameFrom() })}><Icon name="podium" /> {t('leaderboard')}</button>
      </div>
      <TopThree board={`bubbles-${props.mode}`} />
    </div>
  );
}
