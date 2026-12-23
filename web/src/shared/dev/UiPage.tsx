// Every shared part of the new look in all its states (docs/ui-style.md). Development only: App.tsx leaves the route
// out of a production build. A new part gets a section here; shared/ui/guide.test.ts checks it.
import { For, type JSX } from 'solid-js';
import { detectLang, setLang } from '../i18n';
import { setTheme, theme } from '../theme';
import { layout } from '../layout';
import { Button } from '../ui/Button';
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
