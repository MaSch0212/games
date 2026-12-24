import { A, Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { createSignal, Show } from 'solid-js';
import { BackCloses, useCameFrom, useNext } from './back';
import { BackButton } from './page/BackButton';
import { Drawer } from './ui/Drawer';

function From() {
  document.title = 'Crates';
  const cameFrom = useCameFrom();
  return <A href="/board" state={cameFrom()}>to the board</A>;
}

const open = (path: string) => {
  window.history.replaceState(null, '', path);
  return render(() => (
    <Router root={(p) => <><BackCloses />{p.children}</>}>
      <Route path="/game" component={From} />
      <Route path="/board" component={() => <BackButton href="/" label="Games" />} />
      <Route path="/" component={() => <p>home</p>} />
    </Router>
  ));
};
const back = () => screen.getByRole('link', { name: /Games|Crates/ });

test('a page opened from another one leads back there', async () => {
  open('/game#levels');
  fireEvent.click(screen.getByRole('link', { name: 'to the board' }));
  await expect.poll(() => location.pathname).toBe('/board');
  expect(back().textContent).toBe('Crates');
  expect(back().getAttribute('href')).toBe('/game#levels');
  fireEvent.click(back());
  await expect.poll(() => location.pathname + location.hash).toBe('/game#levels');
});

test('a page opened on its own leads to its parent', async () => {
  open('/board');
  expect(back().textContent).toBe('Games');
  fireEvent.click(back());
  await expect.poll(() => location.pathname).toBe('/');
});

const withDrawer = () => {
  window.history.replaceState({ _depth: window.history.state?._depth }, '', '/list'); // (the router's count of the entries goes on)
  return render(() => (
    <Router root={(p) => <><BackCloses />{p.children}</>}>
      <Route path="/list" component={() => <A href="/play">play</A>} />
      <Route path="/play" component={() => {
        const [open, setOpen] = createSignal(true), next = useNext();
        return <><div class="way"><BackButton href="/list" label="List" /></div><button onClick={() => next('/play?n=2')}>next</button><Show when={open()}><Drawer label="More" through=".way a" onClose={() => setOpen(false)}><BackButton href="/list" label="List" /></Drawer></Show></>;
      }} />
    </Router>
  ));
};
const play = async () => { fireEvent.click(await screen.findByRole('link', { name: 'play' })); await screen.findByRole('dialog'); };

test("the browser's way back closes what lies over the page, then leaves it", async () => {
  withDrawer();
  await play();
  window.history.back();
  await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
  await expect.poll(() => location.pathname).toBe('/play');
  window.history.back();
  await expect.poll(() => location.pathname).toBe('/list');
});

test('a tap on the way back behind the drawer closes it and leaves at once', async () => {
  withDrawer();
  await play();
  fireEvent.click(document.querySelector('.ui-drawer-veil')!, { clientX: 0, clientY: 0 }); // (jsdom: every element lies at 0, 0)
  await expect.poll(() => location.pathname).toBe('/list');
});

test('the next level takes the place of the one played in the history', async () => {
  withDrawer();
  await play();
  const before = window.history.length;
  fireEvent.click(screen.getByText('next'));
  await expect.poll(() => location.search).toBe('?n=2');
  expect(window.history.length).toBe(before);
});
