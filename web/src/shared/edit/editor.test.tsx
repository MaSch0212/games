import { Route, Router, useNavigate } from '@solidjs/router';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { beforeEach, expect, test, vi } from 'vitest';
import { useEditor, type Editor, type EditStore } from './editor';
import { EditRoute } from './EditRoute';
import { LeaveDialog } from './LeaveDialog';

type Kept = { name: string; level: string[]; shared: boolean };
let ed: Editor<string[]>, go: ReturnType<typeof useNavigate>, store: EditStore<string[]>, all: () => Record<string, Kept>, made: number;

function World(props: { id?: string; made: (id: string) => void }) {
  go = useNavigate();
  ed = useEditor<string[]>({ path: '/game', id: props.id, made: props.made, store, blank: () => ['..'] });
  made++;
  return <><p>Editor of {ed.id() ?? 'a new level'}</p><Show when={ed.leaving()}><LeaveDialog name={ed.name()} onAnswer={ed.answer} /></Show></>;
}
beforeEach(() => {
  const [levels, setLevels] = createSignal<Record<string, Kept>>({ one: { name: 'One', level: ['a.'], shared: false }, two: { name: 'Two', level: ['b.'], shared: true } });
  let n = 0;
  const put = (id: string, k: Kept) => { setLevels((l) => ({ ...l, [id]: k })); return id; };
  all = levels; made = 0;
  store = {
    find: (id) => levels()[id] ?? null, create: (name, level) => put(`new${++n}`, { name, level, shared: false }), update: (id, name, level) => { put(id, { name, level, shared: false }); },
    copy: (id, name) => put(`copy${++n}`, { ...levels()[id], name, shared: false }), publish: vi.fn(async (id: string) => { put(id, { ...levels()[id], shared: true }); return 'ok' as const; }),
  };
});
/** Comes to the editor from the Workshop, so there is something to go back to. */
async function open(path: string) {
  window.history.replaceState({ ...window.history.state }, '', '/workshop'); // keeps the router's count of the entries
  render(() => (
    <Router>
      <Route path="/workshop" component={() => { go = useNavigate(); return <p>Workshop</p>; }} />
      <Route path="/game/editor/:id?" component={() => <EditRoute back={{ href: '/workshop', label: 'Workshop' }} has={(id) => !!store.find(id)}>{(id, m) => <World id={id} made={m} />}</EditRoute>} />
      <Route path="/game/mine/:id" component={() => <p>Playing</p>} />
    </Router>
  ));
  await screen.findByText('Workshop');
  go(path);
}
const key = (k: string, o = {}) => fireEvent.keyDown(document.body, { key: k, cancelable: true, ...o });
const answer = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('the first save gives a new level its id and address, and the editor stays the same', async () => {
  await open('/game/editor');
  await screen.findByText('Editor of a new level');
  expect([ed.unsaved(), ed.saveable()]).toEqual([false, true]);
  ed.history.commit(['x.']); ed.rename('  Mine ');
  expect(ed.unsaved()).toBe(true);
  ed.save();
  await screen.findByText('Editor of new1');
  await waitFor(() => expect(location.pathname).toBe('/game/editor/new1'));
  expect([all().new1.name, all().new1.level, ed.unsaved(), ed.saveable(), made]).toEqual(['Mine', ['x.'], false, false, 1]);
  ed.undo();
  expect([ed.level(), ed.unsaved()]).toEqual([['..'], true]); // what was drawn before can still be undone
});

test('undo and redo go past a new name without touching it', async () => {
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  ed.history.commit(['c.']); ed.rename('Other'); ed.history.commit(['..']);
  ed.undo(); ed.undo();
  expect([ed.name(), ed.level()]).toEqual(['Other', ['a.']]);
  ed.redo();
  expect([ed.name(), ed.level()]).toEqual(['Other', ['c.']]);
});

test('the keys undo, redo and save, with Ctrl and without, but not while a name is typed', async () => {
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  ed.history.commit(['c.']);
  key('z'); expect(ed.level()).toEqual(['a.']);
  key('y'); expect(ed.level()).toEqual(['c.']);
  key('z', { ctrlKey: true }); expect(ed.level()).toEqual(['a.']);
  key('Z', { ctrlKey: true, shiftKey: true }); expect(ed.level()).toEqual(['c.']);
  const field = document.body.appendChild(document.createElement('input'));
  fireEvent.keyDown(field, { key: 'z' }); fireEvent.keyDown(field, { key: 's' });
  expect([ed.level(), ed.unsaved()]).toEqual([['c.'], true]);
  expect(fireEvent.keyDown(field, { key: 's', ctrlKey: true, cancelable: true })).toBe(false); // not the browser's own
  expect([all().one.level, ed.unsaved()]).toEqual([['c.'], false]);
  field.remove();
});

test('leaving with changes asks once, and staying stays', async () => {
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  ed.history.commit(['c.']);
  go('/workshop'); go('/workshop');
  expect(await screen.findAllByRole('alertdialog')).toHaveLength(1);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect([ed.unsaved(), location.pathname]).toEqual([true, '/game/editor/one']);
  go('/workshop');
  await screen.findByRole('alertdialog');
  answer('Leave without saving');
  await screen.findByText('Workshop');
  expect(all().one.level).toEqual(['a.']);
});

test('the browser’s back asks too, and saves a new level before it leaves', async () => {
  await open('/game/editor');
  await screen.findByText('Editor of a new level');
  ed.history.commit(['x.']);
  window.history.back();
  await screen.findByRole('alertdialog');
  await waitFor(() => expect(location.pathname).toBe('/game/editor')); // the router has gone forward again
  answer('Save and leave');
  await screen.findByText('Workshop');
  expect([all().new1.name, all().new1.level]).toEqual(['Untitled level', ['x.']]);
});

test('a new level nobody touched is left without a question', async () => {
  await open('/game/editor');
  await screen.findByText('Editor of a new level');
  go('/workshop');
  await screen.findByText('Workshop');
  expect(Object.keys(all())).toEqual(['one', 'two']);
});

test('Play saves first', async () => {
  await open('/game/editor');
  await screen.findByText('Editor of a new level');
  ed.history.commit(['x.']);
  ed.play();
  await screen.findByText('Playing');
  expect([location.pathname, all().new1.level]).toEqual(['/game/mine/new1', ['x.']]);
  window.history.back(); // and leads back to the saved level, not to an empty editor
  await screen.findByText('Editor of new1');
});

test('Play hands an unchanged level to the store too, which may know more of it by now', async () => {
  const update = vi.spyOn(store, 'update');
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  expect([ed.unsaved(), update.mock.calls.length]).toEqual([false, 0]);
  ed.play();
  await screen.findByText('Playing');
  expect([location.pathname, update.mock.calls]).toEqual(['/game/mine/one', [['one', 'One', ['a.']]]]);
});

test('a shared level can not be changed; its copy is another editor', async () => {
  await open('/game/editor/two');
  await screen.findByText('Editor of two');
  ed.rename('x'); key('z');
  expect([ed.shared(), ed.name(), ed.canUndo(), ed.saveable()]).toEqual([true, 'Two', false, false]);
  ed.copy();
  await screen.findByText('Editor of copy1');
  expect([ed.name(), ed.shared(), made]).toEqual(['Two (copy)', false, 2]);
});

test('sharing saves first and ends the editing', async () => {
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  ed.history.commit(['c.']);
  expect(await ed.share('Ann')).toBe('ok');
  expect(store.publish).toHaveBeenCalledWith('one', 'Ann');
  expect([all().one.level, ed.shared(), ed.unsaved()]).toEqual([['c.'], true, false]);
});

test('a level that is not there is said, with the way to the Workshop', async () => {
  await open('/game/editor/nothing');
  expect((await screen.findByRole('alert')).textContent).toContain('This level is not here');
  expect(made).toBe(0);
  fireEvent.click(screen.getByRole('link', { name: 'To the Workshop' }));
  await screen.findByText('Workshop');
});

test('a newer version from another device is taken in, as a step, unless something was changed here', async () => {
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  store.update('one', 'Renamed', ['n.']); // the sync
  expect([ed.name(), ed.level(), ed.unsaved()]).toEqual(['Renamed', ['n.'], false]);
  ed.undo();
  expect([ed.level(), ed.unsaved()]).toEqual([['a.'], true]);
  store.update('one', 'Renamed', ['m.']);
  expect(ed.level()).toEqual(['a.']); // changed here: it stays, and saving it is the newer one
  ed.save();
  expect(all().one).toEqual({ name: 'Renamed', level: ['a.'], shared: false });
});

test('a level deleted on another device while it is open is saved as a new one', async () => {
  const has = vi.spyOn(store, 'find');
  await open('/game/editor/one');
  await screen.findByText('Editor of one');
  ed.history.commit(['c.']);
  has.mockImplementation((id) => (id === 'one' ? null : all()[id] ?? null));
  store.create('Another', ['q.']); // the store changes, and everything that reads it asks again
  expect(screen.getByText('Editor of one')).toBeTruthy();
  ed.save();
  await screen.findByText('Editor of new2');
  expect([all().new2.name, all().new2.level]).toEqual(['One', ['c.']]);
});

test('before the app loads again the same question is asked, and the browser asks no second time', async () => {
  await open('/game/editor');
  await screen.findByText('Editor of a new level');
  const asks = () => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; };
  expect(await ed.mayLeave()).toBe(true);
  ed.history.commit(['x.']);
  const no = ed.mayLeave();
  await screen.findByRole('alertdialog');
  answer('Keep building');
  expect([await no, asks()]).toEqual([false, true]);
  const yes = ed.mayLeave();
  await screen.findByRole('alertdialog');
  answer('Leave without saving');
  expect([await yes, asks(), Object.keys(all())]).toEqual([true, false, ['one', 'two']]);
  const kept = ed.mayLeave();
  await screen.findByRole('alertdialog');
  answer('Save and leave');
  expect([await kept, all().new1.level, location.pathname]).toEqual([true, ['x.'], '/game/editor/new1']); // where the app comes back to
});
