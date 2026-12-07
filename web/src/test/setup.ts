import { afterEach } from 'vitest';
import { cleanup } from '@solidjs/testing-library';
import { forgetCatalog } from '../sokoban/state/levels';

afterEach(() => {
  cleanup();
  forgetCatalog();
  localStorage.clear();
  document.body.className = '';
});

// jsdom has no canvas; the renderer treats a missing context as "draw nothing"
HTMLCanvasElement.prototype.getContext = () => null;
