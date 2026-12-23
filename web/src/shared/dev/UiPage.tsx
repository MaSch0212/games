// Every shared part of the new look in all its states (docs/ui-style.md). Development only: App.tsx leaves the route
// out of a production build. A new part gets a section here; shared/ui/guide.test.ts checks it.
import { createSignal, For, type JSX } from 'solid-js';
import { detectLang, setLang } from '../i18n';
import { setTheme, theme } from '../theme';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FixedValue } from '../ui/FixedValue';
import { Progress } from '../ui/Progress';
import { Badges, Stars, TierBars } from '../ui/Signs';
import { Choice } from '../ui/Choice';
import { Slider } from '../ui/Slider';
import { TextField } from '../ui/TextField';
import { Toggle } from '../ui/Toggle';
import { RangeBar, type Range } from '../ui/RangeBar';
import './ui-page.css';

const SECTIONS: { name: string; view: () => JSX.Element }[] = [
  { name: 'Button', view: () => (
    <>
      <div class="ui-page-row">
        <Button icon="play" kind="gold">Next level</Button>
        <Button icon="pencil">Edit a copy</Button>
        <Button icon="trash-2" kind="red">Delete for good</Button>
        <Button kind="quiet">Not now</Button>
        <Button disabled icon="undo-2">Undo</Button>
        <Button href="/settings" icon="settings">A link</Button>
      </div>
      <div class="ui-page-row">
        <Button shape="tile" icon="undo-2">Undo</Button>
        <Button shape="tile" icon="lightbulb">Tip</Button>
        <Button shape="tile" icon="pencil" pressed>Pencil</Button>
        <Button shape="tile" icon="rotate-ccw" disabled>Restart</Button>
        <Button shape="round" icon="menu" label="More" sfx="open" />
        <Button shape="round" icon="funnel" label="Filters" />
        <Button shape="round" icon="search" label="Search" />
        <Button shape="round" icon="chevrons-right" label="Skip" />
        <Button shape="round" icon="cloud-off" label="No connection" />
      </div>
    </>
  ) },
  { name: 'Card, Progress', view: () => (
    <div class="ui-page-cols">
      <Card label="An ordinary card"><b>An ordinary card</b><br />59 of 710 levels<br /><br /><Progress value={59} max={710} label="Levels solved" /></Card>
      <Card label="The one that matters most" lit><b>The one that matters most</b><br />All solved<br /><br /><Progress value={1} max={1} label="Levels solved" /></Card>
      <Card href="/crates" label="Crates"><b>A card that leads somewhere</b><br />Pressed as a whole.</Card>
    </div>
  ) },
  { name: 'Signs, FixedValue', view: () => (
    <>
      <div class="ui-page-row"><For each={['Easy', 'Medium', 'Hard', 'Expert', 'Master']}>{(n, i) => <TierBars tier={i() + 1} name={n} />}</For><TierBars tier={4} name="Expert" size={26} /></div>
      <div class="ui-page-row"><For each={[0, 1, 2, 3]}>{(n) => <Stars n={n} />}</For><Stars n={3} tip /><Stars n={2} size={30} /></div>
      <div class="ui-page-row"><Badges first="Flawless" /><Badges second="Optimal" /><Badges first="Flawless" second="Optimal" /><Badges first="Flawless" second="Optimal" size={32} /></div>
      <div class="ui-page-row"><For each={['0:07', '59:59', '1:23:45', '101:23:45']}>{(v) => <span class="ui-page-box"><FixedValue value={v} usual="59:59" /></span>}</For></div>
    </>
  ) },
  { name: 'Choice, Toggle, Slider, TextField', view: () => {
    const [part, setPart] = createSignal<'daily' | 'holidays' | 'rush'>('daily');
    const [on, setOn] = createSignal(true);
    const [volume, setVolume] = createSignal(0.5);
    const [name, setName] = createSignal('Pim');
    return (
      <>
        <div class="ui-page-row">
          <Choice label="Challenges" value={part()} onChange={setPart} options={[{ id: 'daily', name: 'Daily', icon: 'calendar-days' }, { id: 'holidays', name: 'Holidays', icon: 'party-popper' }, { id: 'rush', name: 'Rush', icon: 'flame' }]} />
          <Toggle label="Music" on={on()} onChange={setOn} /><Toggle label="Off" on={false} disabled onChange={() => {}} />
        </div>
        <div class="ui-page-cols">
          <Slider label="Music" value={volume()} min={0} max={1} step={0.05} muted={!on()} text={(v) => `${Math.round(v * 100)} %`} onChange={setVolume} />
          <TextField label="Username" value={name()} max={20} onInput={setName} error={name().length < 3 ? 'At least 3 letters' : undefined} />
          <TextField label="Search" hideLabel icon="search" type="search" placeholder="Search a player" value="" onInput={() => {}} />
        </div>
      </>
    );
  } },
  { name: 'RangeBar', view: () => {
    const [tiers, setTiers] = createSignal<Range>([1, 3]);
    const [sizes, setSizes] = createSignal<Range>([2, 2]);
    return (
      <div class="ui-page-cols">
        <RangeBar label="Difficulty" fromLabel="Easiest new level" toLabel="Hardest new level" value={tiers()} onChange={setTiers}
          stops={['Easy', 'Medium', 'Hard', 'Expert', 'Master'].map((name, i) => ({ name, colour: `var(--ui-tier-${i + 1})` }))} />
        <RangeBar label="Size" fromLabel="Smallest" toLabel="Largest" value={sizes()} onChange={setSizes} stops={['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Giant'].map((name) => ({ name }))} />
      </div>
    );
  } },
];

export default function UiPage() {
  return (
    <main class="ui-page">
      <h1>The shared parts</h1>
      <div class="ui-page-row">
        <Button icon="sun-moon" onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>{theme() === 'light' ? 'Dark' : 'Light'}</Button>
        <Button onClick={() => setLang(detectLang() === 'de' ? 'en' : 'de')}>{detectLang() === 'de' ? 'English' : 'Deutsch'}</Button>
        <span>{layout()}</span>
      </div>
      <For each={SECTIONS}>{(s) => <section id={s.name}><h2>{s.name}</h2>{s.view()}</section>}</For>
    </main>
  );
}
