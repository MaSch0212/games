import { A, Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { useCameFrom } from './back';
import { BackButton } from './page/BackButton';

function From() {
  document.title = 'Crates';
  const cameFrom = useCameFrom();
  return <A href="/board" state={cameFrom()}>to the board</A>;
}

const open = (path: string) => {
  window.history.replaceState(null, '', path);
  return render(() => (
    <Router>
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
