// How the players with a username did on a Hive daily challenge (GET /api/hive/daily/<date>/results), like the other
// games': only usernames and results, ranked by fewest mistakes, then by time.
import { createResource, For, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { t } from '../i18n';
import { Badges, clock, Stars } from '../Stars';

export type DailyResult = { rank: number; username: string; mistakes: number; seconds?: number; stars: number; flawless?: boolean; swift?: boolean; onTime?: boolean; me?: boolean };
export type DailyResults = { date: string; solved: number; entries: DailyResult[]; me: DailyResult | null };

async function load(date: string): Promise<DailyResults> {
  const res = await fetch(`/api/hive/daily/${encodeURIComponent(date)}/results`, { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const body = await res.json();
  if (!Array.isArray(body?.entries)) throw new Error('invalid answer');
  return body;
}

function Row(props: { r: DailyResult }) {
  return (
    <li class="result" classList={{ me: !!props.r.me }}>
      <span class="result-rank">{props.r.rank}</span>
      <span class="result-name">{props.r.username}<Show when={props.r.me}> <span class="muted">({t('you')})</span></Show></span>
      <span class="result-moves">{props.r.mistakes === 1 ? t('mistakes1') : t('mistakesN', { n: props.r.mistakes })}<Show when={props.r.seconds != null}> · {clock(props.r.seconds!)}</Show></span>
      <span class="result-marks">
        <span class="stars small"><Stars n={props.r.stars} /></span>
        <Badges flawless={!!props.r.flawless} swift={!!props.r.swift} />
        <Show when={props.r.onTime} fallback={<Icon name="clock" class="i day-late" label={t('late')} />}>
          <Icon name="circle-check" class="i day-on-time" label={t('onTime')} />
        </Show>
      </span>
    </li>
  );
}

export function ResultsDialog(props: { date: string; title: string; onClose: () => void }) {
  const [results, { refetch }] = createResource(() => props.date, load);
  let close!: HTMLButtonElement;
  onMount(() => {
    queueMicrotask(() => close.focus());
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); props.onClose(); } };
    addEventListener('keydown', onKey, true);
    onCleanup(() => removeEventListener('keydown', onKey, true));
  });
  const meBelow = () => { const r = results(); return r?.me && !r.entries.some((e) => e.me) ? r.me : null; };
  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div class="dialog wide results-dialog" role="dialog" aria-modal="true" aria-labelledby="results-title">
        <h2 id="results-title"><Icon name="podium" /> {t('resultsTitle')}</h2>
        <p class="muted">{props.title}</p>
        <Show when={!results.loading} fallback={<p class="muted">{t('resultsLoading')}</p>}>
          <Show when={!results.error && results()} fallback={<p class="muted">{t('resultsOffline')} <button type="button" onClick={() => void refetch()}>{t('retry')}</button></p>}>
            {(r) => (
              <Show when={r().entries.length} fallback={<p class="muted">{t('resultsEmpty')}</p>}>
                <p class="muted small">{r().solved === 1 ? t('resultsCount1') : t('resultsCount', { n: r().solved })}</p>
                <ol class="results">
                  <For each={r().entries}>{(e) => <Row r={e} />}</For>
                  <Show when={meBelow()}>{(me) => <Row r={me()} />}</Show>
                </ol>
              </Show>
            )}
          </Show>
        </Show>
        <p class="muted small">{t('resultsNote')}</p>
        <div class="row"><button ref={close} type="button" data-sfx="close" onClick={() => props.onClose()}>{t('close')}</button></div>
      </div>
    </div>
  );
}
