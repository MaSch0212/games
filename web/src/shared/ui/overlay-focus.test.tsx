import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Dialog } from './Dialog';
import { Menu, MenuItem } from './Menu';

test('Safari gives a tapped button no focus: the button gets it when what it opened closes', () => {
  const [open, setOpen] = createSignal(false);
  render(() => <><button onClick={() => setOpen(true)}>Open</button><Show when={open()}><Dialog label="D" onClose={() => setOpen(false)}><button>In</button></Dialog></Show></>);
  const b = screen.getByText('Open');
  fireEvent.click(b);
  expect(document.activeElement).not.toBe(b);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(document.activeElement).toBe(b);
});

test('Tab passes by what a style hides', () => {
  render(() => <Dialog label="D"><button>One</button><button ref={(el) => { el.checkVisibility = () => false; }}>Hidden</button><button>Two</button></Dialog>);
  screen.getByText('One').focus();
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(screen.getByText('Two'));
});

test('an entry that leads somewhere can do something too', () => {
  const act = vi.fn(), b = document.body.appendChild(document.createElement('button'));
  render(() => <Router><Route path="*" component={() => <Menu anchor={b} label="M" onClose={() => {}}><MenuItem href="/x" onClick={act}>Go</MenuItem></Menu>} /></Router>);
  fireEvent.click(screen.getByText('Go'));
  expect(act).toHaveBeenCalledOnce();
  b.remove();
});
