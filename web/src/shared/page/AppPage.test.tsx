import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppPage, useAppTab, type AppPageProps } from './AppPage';

vi.mock('../account', () => ({ signInEnabled: () => true }));
beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); Element.prototype.scrollTo = vi.fn() as never; });

function Page(props: AppPageProps) {
  const [tab, setTab] = useAppTab('achievements', 'overview', props);
  return <AppPage page="achievements" tab={tab()} onTab={setTab} over={props.over} tabs={['overview', 'crates'].map((id) => ({ id, name: id, icon: 'medal' }))}><p>shown: {tab()}</p></AppPage>;
}
const open = async (url: string, props: AppPageProps = {}) => {
  window.history.replaceState(null, '', url);
  render(() => <Router><Route path="*" component={() => <Page {...props} />} /></Router>);
  await screen.findByText(/^shown/);
};

test('as a page, its address keeps the tab, and the other two pages are a button away', async () => {
  await open('/achievements');
  fireEvent.click(screen.getByRole('tab', { name: 'crates' }));
  await screen.findByText('shown: crates');
  expect(location.pathname + location.hash).toBe('/achievements#crates');
  expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings');
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('aria-label')).filter((n) => n === 'Leaderboard' || n === 'Settings')).toEqual(['Leaderboard', 'Settings']);
});

test('over a level it starts where it is told, leaves the address alone and closes with its cross or Escape', async () => {
  const over = vi.fn();
  await open('/crates/level/3', { over, start: 'crates' });
  expect(screen.getByRole('dialog', { name: 'Achievements' })).toBeTruthy();
  expect(screen.getByText('shown: crates')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'overview' }));
  expect(location.pathname + location.hash).toBe('/crates/level/3');
  expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(over).toHaveBeenCalledTimes(2);
});
