import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { Button } from './Button';

test('a button without text has a name', () => {
  render(() => <Button icon="menu" shape="round" label="More" />);
  const b = screen.getByRole('button', { name: 'More' });
  expect(b.title).toBe('More');
  expect(b.getAttribute('type')).toBe('button');
});

test('a button that leads somewhere is a link', async () => {
  render(() => <Router><Route path="*" component={() => <Button href="/crates">Crates</Button>} /></Router>);
  const a = await screen.findByRole('link', { name: 'Crates' });
  expect(a.getAttribute('href')).toBe('/crates');
  expect(a.className).toContain('ui-btn');
});

test('pressed, open and disabled are told', () => {
  const onClick = vi.fn();
  render(() => <><Button pressed>Pencil</Button><Button expanded popup="menu">Sort</Button><Button disabled onClick={onClick}>Undo</Button></>);
  expect(screen.getByRole('button', { name: 'Pencil' }).getAttribute('aria-pressed')).toBe('true');
  const sort = screen.getByRole('button', { name: 'Sort' });
  expect([sort.getAttribute('aria-expanded'), sort.getAttribute('aria-haspopup')]).toEqual(['true', 'menu']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(onClick).not.toHaveBeenCalled();
});

test('it carries its own sound', () => {
  render(() => <><Button sfx="open">Help</Button><Button>Undo</Button></>);
  expect(screen.getByRole('button', { name: 'Help' }).dataset.sfx).toBe('open');
  expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('data-sfx')).toBe(false);
});
