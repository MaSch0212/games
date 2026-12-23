// A level somebody built, on the shelves of the Workshop: its picture, its name, one line about it, how hard it is and
// how the player did. An own level has Play and a menu; one of another player has only Play, and the whole card leads there.
import { Show } from 'solid-js';
import { Icon } from '../Icon';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Stars } from '../ui/Signs';
import type { LevelResult, LevelTier } from './game';
import { TierSign } from './LevelCard';
import './shelf-card.css';

/** What stands in place of the difficulty while there is none: not checked yet (`help`), or something is wrong (`bad`). */
export type ShelfSign = { text: string; kind: 'help' | 'bad' };

export function ShelfCard(props: {
  name: string;
  /** below the name: who built it, when it changed, whether it can be shared */
  line: string;
  /** in place of the line for a moment: something was done, or not */
  news?: { text: string; bad?: boolean };
  picture?: string;
  /** which part of a picture that is too tall is shown */
  from?: 'middle' | 'top';
  tier?: LevelTier; sign?: ShelfSign; result?: LevelResult | null;
  /** `label`: says which level; without `href` it cannot be played yet */
  play: { label: string; href?: string; state?: unknown };
  menu?: { label: string; open: boolean; onOpen: (button: HTMLElement) => void };
}) {
  const inside = () => (
    <>
      <span class="ui-shelf-picture" data-from={props.from ?? 'middle'}><Show when={props.picture}>{(src) => <img src={src()} alt="" draggable={false} />}</Show></span>
      <span class="ui-shelf-text">
        <strong>{props.name}</strong>
        <span class="ui-shelf-line" data-news={props.news ? (props.news.bad ? 'bad' : 'good') : undefined} role={props.menu ? 'status' : undefined}>{props.news?.text ?? props.line}</span>
        <span class="ui-shelf-signs">
          <Show when={props.tier} fallback={
            <Show when={props.sign}>{(s) => <span class="ui-shelf-sign" data-kind={s().kind}><Icon name={s().kind === 'bad' ? 'alert' : 'flask-conical'} class="ui-i" />{s().text}</span>}</Show>
          }>{(x) => <TierSign tier={x()} />}</Show>
          <Show when={props.result}>{(r) => <Stars n={r().stars} tip={r().tip} size={14} />}</Show>
        </span>
      </span>
    </>
  );
  return (
    <Show when={props.menu} fallback={
      <Card class="ui-shelf-card" href={props.play.href} state={props.play.state} label={[props.play.label, props.line, props.tier?.name].filter(Boolean).join(', ')}>
        {inside()}
        <span class="ui-btn ui-raised ui-round ui-shelf-play"><Icon name="play" class="ui-i" /></span>
      </Card>
    }>
      {(menu) => (
        <Card class="ui-shelf-card" label={props.name}>
          {inside()}
          <span class="ui-shelf-buttons">
            <Button shape="round" icon="play" label={props.play.label} href={props.play.href} state={props.play.state} disabled={!props.play.href} />
            <Button shape="round" icon="ellipsis" label={menu().label} popup="menu" expanded={menu().open} sfx={menu().open ? 'close' : 'open'} onClick={(e) => menu().onOpen(e.currentTarget as HTMLElement)} />
          </span>
        </Card>
      )}
    </Show>
  );
}
