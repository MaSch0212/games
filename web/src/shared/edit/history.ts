// Undo and redo of a level in an editor, whatever a level is there: a value that is never changed, only replaced by
// another. One stroke of the pen is one step, however many cells it passed; so are Clear, Generate and all else.
// What is not part of the value (the level's name) is no step and is never taken back.
import { batch, createSignal } from 'solid-js';

export type History<L> = ReturnType<typeof createHistory<L>>;

/** `same`: two values that are no step apart; `most`: how many steps are kept. */
export function createHistory<L>(start: L, o: { same?: (a: L, b: L) => boolean; most?: number } = {}) {
  const same = o.same ?? ((a: L, b: L) => a === b || JSON.stringify(a) === JSON.stringify(b)), most = o.most ?? 200;
  const [value, setValue] = createSignal<L>(start);
  const [past, setPast] = createSignal<L[]>([]), [future, setFuture] = createSignal<L[]>([]);
  // what was there before the stroke under way
  const [before, setBefore] = createSignal<{ value: L } | null>(null);

  const step = (from: L) => { setPast((p) => [...p, from].slice(-most)); setFuture([]); };
  const end = () => batch(() => {
    const b = before();
    setBefore(null);
    if (b && !same(b.value, value())) step(b.value);
  });
  return {
    /** as it is now, in the middle of a stroke too */
    value,
    /** a step of its own; nothing when nothing changes. A stroke under way is a step before it. */
    commit(next: L) {
      batch(() => {
        end();
        if (same(next, value())) return;
        step(value());
        setValue(() => next);
      });
    },
    /** part of a stroke, which it begins when none is under way; `end` makes one step of all of them */
    draw(next: L) {
      batch(() => {
        if (!before()) setBefore({ value: value() });
        setValue(() => next);
      });
    },
    end,
    /** takes back the stroke under way, without a step (a second finger: it was the start of a zoom) */
    cancel() {
      const b = before();
      if (b) batch(() => { setBefore(null); setValue(() => b.value); });
    },
    drawing: () => !!before(),
    canUndo: () => past().length > 0,
    canRedo: () => future().length > 0,
    /** nothing happens in the middle of a stroke, nor when there is nothing to take back */
    undo() {
      const p = past();
      if (before() || !p.length) return;
      batch(() => { setFuture((f) => [value(), ...f]); setPast(p.slice(0, -1)); setValue(() => p[p.length - 1]); });
    },
    redo() {
      const f = future();
      if (before() || !f.length) return;
      batch(() => { setPast((p) => [...p, value()]); setFuture(f.slice(1)); setValue(() => f[0]); });
    },
  };
}
