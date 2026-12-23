// The Levels tab: the level to play next, today's challenge, a holiday that is on, the totals (where there is room), and
// every level of the campaign in one list.
import { children, createMemo, Show } from 'solid-js';
import { filterQuery, goalText, nextUpOf } from '../LevelFilters';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { HolidayEdge } from '../page/HolidayEdge';
import { filled } from '../slot';
import { Card } from '../ui/Card';
import { Loading, Skeleton } from '../ui/Loading';
import { Badges, Stars } from '../ui/Signs';
import { StateCard } from '../ui/StateCard';
import type { Hub, HubGame, HubView } from './game';
import { LevelCard } from './LevelCard';
import { LevelFilter, LevelList } from './LevelList';
import { LevelTile } from './LevelTile';
import { count, inARow, t } from './strings';
import './levels.css';

/** Today's challenge: leads to the Challenges tab. */
export function TodayCard(props: { game: HubGame }) {
  return (
    <Show when={props.game.today()}>
      {(x) => (
        <Card class="ui-today" href={`${props.game.path}#daily`}>
          <Icon name={x().solved ? 'circle-check' : 'calendar-days'} class="ui-i" />
          <span class="ui-today-text"><strong>{t('today')}</strong>
            <span>{x().solved ? t('solved') : ''}{x().solved && x().days ? ' · ' : ''}<Show when={x().days || !x().solved}><span class="ui-flame"><Icon name="flame" class="ui-i" />{x().days ? inARow(x().days) : t('open')}</span></Show></span>
          </span>
          <Icon name="chevron-right" class="ui-i" />
        </Card>
      )}
    </Show>
  );
}

function levels(hub: Hub) {
  const { game, filters } = hub, source = game.levels();
  const list = source.list, second = { filter: game.badges.notSecond, goal: game.badges.goSecond };
  const up = createMemo(() => nextUpOf(list(), game.done, source.next(), game.missing));
  const shown = createMemo(() => list().map((level, i) => ({ level, i })).filter(({ level, i }) => !filters.active() || (source.playable(i) && filters.passes(level))));
  const totals = createMemo(() => {
    let solved = 0, stars = 0, first = 0, both = 0;
    for (const l of list()) { const r = game.result(l); if (!r) continue; solved++; stars += r.stars; first += r.first ? 1 : 0; both += r.second ? 1 : 0; }
    return { solved, stars, first, second: both };
  });
  const upright = () => layout() === 'phone' || layout() === 'tablet';
  const href = (i: number) => `${game.path}/level/${i + 1}${filterQuery(filters.state.show)}`;
  const NextUp = () => (
    <Show when={up()}>
      {(u) => {
        const level = () => list()[u().i], playing = () => !u().goal && !!game.inPlay?.(level()), result = () => (u().goal ? game.result(level()) : null);
        return (
          <LevelCard href={`${game.path}/level/${u().i + 1}`} kicker={u().goal ? goalText(u().goal!, second) : t(playing() ? 'inPlay' : 'nextUp')} title={t('level', { n: u().i + 1 })}
            tier={game.tier(level())} picture={game.picture(level())} play={t(playing() ? 'resume' : 'play')} edge={<HolidayEdge />}>
            <Show when={result()}>{(r) => <span class="ui-next-result"><Stars n={r().stars} tip={r().tip} /><Badges first={r().first ? game.badges.first : undefined} second={r().second ? game.badges.second : undefined} /></span>}</Show>
          </LevelCard>
        );
      }}
    </Show>
  );
  const Totals = () => (
    <Card class="ui-totals" label={t('levels')}>
      <span><b class="ui-total-stars"><Icon name="star" class="ui-i" />{count(totals().stars)}</b>{t('totalStars')}</span>
      <span><b class="ui-total-first"><Icon name="badge-check" class="ui-i" />{count(totals().first)}</b>{game.badges.first}</span>
      <span><b class="ui-total-second"><Icon name="badge-star" class="ui-i" />{count(totals().second)}</b>{game.badges.second}</span>
    </Card>
  );
  /** What has its season stands right below the next level on small screens and an upright tablet, where it takes the totals' place; elsewhere after today's challenge. */
  const Aside = () => {
    const season = children(() => game.season?.());
    const has = () => filled(season.toArray());
    const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
    return (
      <>
        <NextUp />
        <Show when={!wide()}>{season()}</Show>
        <TodayCard game={game} />
        <Show when={wide()}>{season()}</Show>
        <Show when={wide() || (layout() === 'tablet' && !has())}><Totals /></Show>
      </>
    );
  };
  return {
    corner: () => <Show when={layout() === 'phone-side'}><LevelFilter hub={hub} /></Show>,
    // upright, a filter leaves the matching levels alone on the page
    aside: () => (
      <Show when={list().length && !(upright() && filters.active())}><Aside /></Show>
    ),
    main: () => (
      <Loading when={source.state() === 'loading'} label={t('loading')} shapes={<><Skeleton height={44} width="60%" /><Skeleton height={320} /></>}>
        <Show when={source.state() === 'ok'} fallback={<StateCard mood="shocked" failed title={t('failed')} text={t('failedText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: source.retry }} />}>
          <LevelList hub={hub} items={shown()} next={up()?.i} split={source.intro} openAtNext
            head={<Show when={!filters.active()} fallback={shown().length === 1 ? t('matching1') : t('matching', { n: count(shown().length) })}><span title={t('ofLabel', { n: count(totals().solved), total: count(list().length) })}><strong>{count(totals().solved)}</strong> {t('of', { n: '', total: count(list().length) }).trim()}</span></Show>}>
            {({ level, i }) => (
              <LevelTile n={i + 1} href={href(i)} tier={game.tier(level)} badges={game.badges} result={game.result(level)} locked={!source.playable(i)} next={i === up()?.i}
                inPlay={game.inPlay?.(level)} lesson={source.lesson?.is(level) ? source.lesson.text : undefined} />
            )}
          </LevelList>
        </Show>
      </Loading>
    ),
  };
}

export const levelsView: HubView = { id: '', name: '', make: levels };
