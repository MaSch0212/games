// A play area whose level is still on its way, or does not come. The frame stands there at once (after 300 ms: what
// comes sooner needs none) with the way back and More, Pim waits in the place of the board, and when it fails a card
// says so in plain words with the one button that helps.
import { createResource, createSignal, Show, type JSX } from 'solid-js';
import type { BackTo } from '../back';
import { createI18n } from '../i18n';
import { late, PimLoading } from '../ui/Loading';
import { StateCard } from '../ui/StateCard';
import { OverLevel, type LevelPage } from './OverLevel';
import { PlayFrame, type PlayLevel } from './PlayFrame';

const { t } = createI18n({
  en: {
    level: 'Level', shared: 'Shared level', loading: 'Loading the level…', failed: 'This level didn’t load', failedText: 'There may be no connection right now. Try again in a moment.', again: 'Try again',
    gone: 'This level isn’t there any more', goneText: 'Its player may have taken it back. There are more in the Workshop.', others: 'Other levels',
  },
  de: {
    level: 'Level', shared: 'Geteiltes Level', loading: 'Das Level wird geladen…', failed: 'Dieses Level wurde nicht geladen', failedText: 'Vielleicht gibt es gerade keine Verbindung. Versuche es gleich noch einmal.', again: 'Erneut versuchen',
    gone: 'Dieses Level gibt es nicht mehr', goneText: 'Vielleicht hat sein Spieler es zurückgenommen. In der Werkstatt gibt es noch mehr.', others: 'Andere Level',
  },
});

/** Thrown by `load` for a shared level that was there and is not any more. */
export class Gone extends Error {}

/** A level looked up in a list from the server (`state`: how asking for it went): one missing from a list that could not be asked for did not load. */
export async function asked<T>(find: Promise<T | null>, state: () => string): Promise<T | null> {
  const level = await find;
  if (!level && state() === 'offline') throw new Error('offline');
  return level;
}

/**
 * `of`: which level (another one loads anew); `load`: null when it has led elsewhere itself (a day not begun yet), throws
 * when the level did not load, `Gone` when it is gone. `level`: what is known of it before; `others`: where a gone one leads.
 */
export function PlayLoad<T>(props: { of: string; load: (of: string) => Promise<T | null>; back: BackTo; level?: PlayLevel; game: string; others?: BackTo; children: (level: T) => JSX.Element }) {
  const [level, { refetch }] = createResource(() => props.of, (of) => props.load(of));
  const [open, setOpen] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  const error = () => (level.loading ? undefined : (level.error as Error | undefined));
  const waits = late(() => level.loading);
  return (
    <>
      {/* settings opened meanwhile stay open: the level waits until they are closed */}
      <Show when={!over() && !level.loading && !level.error && level()} keyed>{(l) => props.children(l as T)}</Show>
      <Show when={waits() || error() || over()}>
        <PlayFrame back={props.back} level={props.level ?? { name: t(props.others ? 'shared' : 'level') }} menuOpen={open()} onMenu={setOpen} menu={{ goals: [], onApp: setOver }}>
          <div class="ui-play-wait">
            <Show when={error()} fallback={<PimLoading now label={t('loading')} />}>
              {(e) => (
                <Show when={e() instanceof Gone && props.others} fallback={<StateCard large failed mood="shocked" title={t('failed')} text={t('failedText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: () => void refetch() }} />}>
                  {(to) => <StateCard large failed mood="looking" title={t('gone')} text={t('goneText')} action={{ name: t('others'), icon: 'hammer', href: to().href }} />}
                </Show>
              )}
            </Show>
          </div>
          <Show when={over()}>{(p) => <OverLevel page={p()} game={props.game} onClose={() => setOver(null)} />}</Show>
        </PlayFrame>
      </Show>
    </>
  );
}
