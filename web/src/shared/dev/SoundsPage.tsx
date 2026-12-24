// Every sound of the app to listen to, and where it is used (docs/audio.md). Development only: App.tsx leaves the route
// out of a production build. The words are in sounds-used.ts, the lines of code are read from the source.
import { createMemo, createSignal, For, Show } from 'solid-js';
import { audioPrefs, jingle, setMusic, sfx, SFX, takesOf, type Jingle, type Sfx, type Track } from '../audio';
import { BackButton } from '../page/BackButton';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { VolumeRow } from '../VolumeRow';
import { JINGLES_USED, MUSIC_USED, placesIn, SOUNDS_USED, type Area, type Use } from './sounds-used';
import './sounds-page.css';

const code = Object.fromEntries(Object.entries(import.meta.glob<string>(['../../**/*.{ts,tsx,js}', '!../../**/*.test.*', '!../../**/dev/**'], { query: '?raw', import: 'default', eager: true }))
  .map(([f, s]) => [f.startsWith('../../') ? f.slice(6) : f.replace(/^\.\.\//, 'shared/'), s]));
const PLACES = placesIn(code, SFX);
const GROUPS = ['Interface', 'Levels', 'Crates', 'Bubbles', 'Win screen'] as const;
const AREAS = ['all', 'Menus', 'Crates', 'Bubbles', 'Hive'] as const;
/** Made from scratch (tools/audio/made.mjs); the others are from Kenney's packs. */
const MADE: readonly Sfx[] = SFX.filter((id) => SOUNDS_USED[id].group === 'Interface');

export default function SoundsPage() {
  const [area, setArea] = createSignal<'all' | Area>('all');
  const [track, setTrack] = createSignal<'off' | Track>('menu');
  const shown = (uses: Use[]) => area() === 'all' || uses.some((u) => u.in === area());
  const quiet = () => !audioPrefs().sfx.on || audioPrefs().sfx.volume <= 0;

  /** Its uses, each played as it is heard there. */
  const Uses = (p: { uses: Use[]; play?: (u: Use) => void }) => (
    <ul class="ui-sounds-uses">
      <For each={p.uses}>{(u) => (
        <li classList={{ 'ui-sounds-other': area() !== 'all' && u.in !== area() }}>
          <Show when={p.play}><Button kind="quiet" shape="round" icon="play" sfx="none" label={`Play: ${u.in}, ${u.when}`} onClick={() => p.play!(u)} /></Show>
          <span><strong>{u.in}</strong> {u.when}
            <Show when={u.rate || u.gain}><small>{[u.rate && `pitch × ${u.rate}`, u.gain && `level × ${u.gain}`].filter(Boolean).join(', ')}</small></Show></span>
        </li>
      )}</For>
    </ul>
  );

  const Sound = (p: { id: Sfx }) => {
    const info = SOUNDS_USED[p.id], of = takesOf(p.id), places = PLACES.filter((x) => x.id === p.id);
    return (
      <section class="ui-card ui-sounds-one" aria-label={p.id}>
        <div class="ui-sounds-head">
          <Button icon="play" sfx="none" label={`Play ${p.id}`} onClick={() => sfx(p.id)}>{p.id}</Button>
          <span>{info.what}<small>{[MADE.includes(p.id) ? 'Made for the app' : 'Kenney', of.takes > 1 && `${of.takes} takes`, of.file !== p.id && `plays ${of.file}`].filter(Boolean).join(' · ')}</small></span>
        </div>
        <Uses uses={info.uses} play={(u) => sfx(p.id, { rate: u.rate, gain: u.gain })} />
        <Show when={places.length}>
          <details><summary>{places.length === 1 ? '1 place' : `${places.length} places`} in the code</summary>
            <ul class="ui-sounds-code"><For each={places}>{(x) => <li>{x.file}:{x.line}</li>}</For></ul></details>
        </Show>
      </section>
    );
  };

  return (
    <main class="ui-sounds">
      <div class="ui-sounds-title"><BackButton href="/dev/ui" label="Workshop" /><h1>Sounds</h1></div>
      <div class="ui-sounds-set">
        <VolumeRow channel="sfx" icon="volume-2" label="Sound effects" />
        <VolumeRow channel="music" icon="music" label="Music" />
        <Choice label="Music" value={track()} onChange={(t) => { setTrack(t); setMusic(t === 'off' ? null : t); }}
          options={[{ id: 'off' as const, name: 'No music' }, ...(Object.keys(MUSIC_USED) as Track[]).map((id) => ({ id, name: MUSIC_USED[id].name }))]} />
        <Choice label="Used in" value={area()} onChange={setArea} options={AREAS.map((id) => ({ id, name: id === 'all' ? 'All' : id }))} />
      </div>
      <Show when={quiet()}><p role="status">The sound effects are muted: turn them on above.</p></Show>
      <For each={GROUPS}>{(g) => {
        const list = createMemo(() => SFX.filter((id) => SOUNDS_USED[id].group === g && shown(SOUNDS_USED[id].uses)));
        return <Show when={list().length}><h2>{g}</h2><div class="ui-sounds-grid"><For each={list()}>{(id) => <Sound id={id} />}</For></div></Show>;
      }}</For>
      <h2>Jingles and music</h2>
      <div class="ui-sounds-grid">
        <For each={(Object.keys(JINGLES_USED) as Jingle[]).filter((j) => shown(JINGLES_USED[j]))}>{(j) => (
          <section class="ui-card ui-sounds-one" aria-label={j}>
            <div class="ui-sounds-head"><Button icon="play" sfx="none" label={`Play ${j}`} onClick={() => jingle(j)}>{j}</Button><span>{j === 'win' ? 'A level won' : 'A level lost'}<small>Kenney</small></span></div>
            <Uses uses={JINGLES_USED[j]} />
          </section>
        )}</For>
        <For each={(Object.keys(MUSIC_USED) as Track[]).filter((t) => shown(MUSIC_USED[t].uses))}>{(t) => (
          <section class="ui-card ui-sounds-one" aria-label={`Music: ${MUSIC_USED[t].name}`}>
            <div class="ui-sounds-head"><Button icon="music" sfx="none" label={`Play the music: ${MUSIC_USED[t].name}`} onClick={() => { setTrack(t); setMusic(t); }}>{t}</Button><span>{MUSIC_USED[t].key}<small>MintoDog</small></span></div>
            <Uses uses={MUSIC_USED[t].uses} />
          </section>
        )}</For>
      </div>
    </main>
  );
}
