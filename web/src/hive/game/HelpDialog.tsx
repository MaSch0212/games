// The help (shared/HelpBook.tsx). Opened by the player (`review`: Help, in a level or from the menu) it is the whole
// of it: how to play (the basics, the controls, a topic per clue) and the solving techniques taught so far (`taught`),
// as two tabs of one list; `at` opens it at a technique's example, as a tip's "How it works" does. Opened by itself
// before a level it holds only what the level brings that the player has not seen: the basics on a first level, new
// clues (`feats`), then the examples of new techniques (`examples`); it can be skipped. `much`: so much is new that
// the player is asked first whether to learn it in the campaign instead (a level outside the campaign).
import { createSignal, Show } from 'solid-js';
import { HelpBook } from '../../shared/HelpBook';
import { Icon } from '../../shared/Icon';
import { t } from '../i18n';
import { howGroup, techGroup, techStart } from './help-topics';

export type Much = { clues: number; techs: number; leave: () => void };

export function HelpDialog(props: {
  basics: boolean; feats: string[]; examples?: { tech: string; id: string }[]; taught?: string[];
  review?: boolean; at?: { tech: string; variant?: string | null }; much?: Much; onClose: () => void;
}) {
  const h = props;
  const [asked, setAsked] = createSignal(!h.much);
  const groups = () => {
    const how = howGroup(h.basics, h.feats);
    if (h.review) return [how, techGroup({ techs: h.taught })];
    // (by itself: one run of cards, the clues first and then the techniques that work with them)
    return [{ ...how, topics: [...how.topics, ...techGroup({ examples: h.examples ?? [] }).topics] }];
  };
  const things = () => h.feats.length + new Set((h.examples ?? []).map((e) => e.tech)).size;
  return (
    <Show when={asked()} fallback={<MuchNew much={h.much!} onStay={() => setAsked(true)} />}>
      <HelpBook
        class="hive-book"
        title={h.review ? t('help') : h.basics ? t('tut.title') : things() === 1 ? t('tut.new1') : t('tut.newN')}
        groups={groups()}
        contents={h.review}
        closable={h.review}
        start={h.at ? techStart(h.at.tech, h.at.variant) : undefined}
        doneLabel={t('gotIt')}
        onClose={() => h.onClose()}
      />
    </Show>
  );
}

/** Before a level that brings much the player has not met: back to the campaign, which teaches it, or on anyway. */
function MuchNew(props: { much: Much; onStay: () => void }) {
  const n = (kind: 'clues' | 'techs') => { const k = props.much[kind]; return k ? t(`much.${kind}${k === 1 ? '1' : 'N'}`, { n: k }) : ''; };
  const what = () => (n('clues') && n('techs') ? t('much.and', { a: n('clues'), b: n('techs') }) : n('clues') || n('techs'));
  return (
    <div class="overlay hive-much" role="dialog" aria-modal="true" aria-labelledby="hive-much-title">
      <div class="dialog">
        <Icon name="compass" />
        <h2 id="hive-much-title">{t('much.title')}</h2>
        <p>{t('much.text', { what: what() })}</p>
        <p>{t('much.hint')}</p>
        <div class="row">
          <button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={() => props.much.leave()}>{t('much.campaign')}</button>
          <button type="button" onClick={() => props.onStay()}>{t('much.stay')}</button>
        </div>
      </div>
    </div>
  );
}
