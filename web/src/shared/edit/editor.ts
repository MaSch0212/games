// What an editor does, the same in every game: the name, undo and redo, Save, Play, a copy, sharing, the question before
// unsaved changes are lost, and the keys. A game brings its store and says when two levels are the same; it draws, checks
// and paints itself.
import { useBeforeLeave, useNavigate } from '@solidjs/router';
import { batch, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js';
import { sfx } from '../audio';
import { overlayOpen } from '../ui/overlay';
import { createHistory } from './history';
import { t } from './strings';

/** What came of sharing (state/mine.ts of every game). */
export type Shared = 'ok' | 'offline' | 'signin' | 'refused' | 'error';

/** `L`: all that Undo brings back (Crates: the rows; Bubbles: rows, seed and power meter; Hive: the workspace). */
export type EditStore<L> = {
  /** null: it is not there */
  find: (id: string) => { name: string; level: L; shared: boolean } | null;
  /** gives its id */
  create: (name: string, level: L) => string;
  /** with what is known of the level (its check); nothing when nothing is new */
  update: (id: string, name: string, level: L) => void;
  /** a level of its own like this one; gives its id */
  copy: (id: string, name: string) => string;
  publish: (id: string, author: string) => Promise<Shared>;
};

export type Editor<L> = ReturnType<typeof useEditor<L>>;

/**
 * `path`: "/crates"; `id`: missing for a new level, which gets one when it is saved first (`made`, from `EditRoute`);
 * `blank`: what a new one starts as; `same`: no step of the history; `key`: what is saved of a level, to know whether it
 * changed (Hive: only the comb, not where it lies in the workspace).
 */
export function useEditor<L>(o: {
  path: string; id?: string; made: (id: string) => void; store: EditStore<L>; blank: () => L;
  same?: (a: L, b: L) => boolean; key?: (level: L) => string; most?: number;
}) {
  const navigate = useNavigate();
  const key = o.key ?? ((l: L) => JSON.stringify(l));
  const found = o.id ? o.store.find(o.id) : null;
  const [id, setId] = createSignal(found ? o.id! : null);
  const start = found?.level ?? o.blank();
  const [name, setName] = createSignal(found?.name ?? '');
  const history = createHistory<L>(start, { same: o.same, most: o.most });

  /** a level shared from here can no longer be changed from that moment on */
  const shared = createMemo(() => { const lid = id(); return !!lid && !!o.store.find(lid)?.shared; });
  const called = () => name().trim() || t('untitled');
  const now = createMemo(() => key(history.value()));
  // a new level nobody touched is nothing to lose, but it may be saved
  const [saved, setSaved] = createSignal({ name: found?.name ?? '', key: key(start) });
  const unsaved = () => !shared() && (now() !== saved().key || (id() ? called() : name().trim()) !== saved().name);
  const saveable = () => !shared() && (!id() || unsaved());

  /** Into the store, also without a change: the store may know more of the level by now (its check). Gives the id, and whether it is a new one. */
  function keep(): { id: string; isNew: boolean } {
    history.end();
    // deleted meanwhile on another device: what is here is a new level then, not lost
    const old = id() && o.store.find(id()!) ? id() : null;
    const n = called(), level = history.value();
    return batch(() => {
      const lid = old ?? o.store.create(n, level);
      if (old) o.store.update(old, n, level); else o.made(lid);
      setId(lid); setName(n); setSaved({ name: n, key: key(level) });
      ours = told(lid);
      return { id: lid, isNew: !old };
    });
  }
  // a newer version that comes from another device is taken in, as a step, unless something was changed here
  const told = (lid: string | null) => { const l = lid ? o.store.find(lid) : null; return l && JSON.stringify([l.name, key(l.level)]); };
  let ours = told(id());
  createEffect(on(() => told(id()), (said) => {
    if (!said || said === ours) return;
    ours = said;
    if (unsaved()) return;
    const l = o.store.find(id()!)!;
    batch(() => { history.commit(l.level); setName(l.name); setSaved({ name: l.name, key: key(l.level) }); });
  }, { defer: true }));
  const address = (lid: string) => `${o.path}/editor/${lid}`;
  /** The entry of the browser's history leads to the saved level, for whoever leaves it now and comes back. */
  const stay = (k: { id: string; isNew: boolean }) => { if (k.isNew) window.history.replaceState(window.history.state, '', address(k.id)); return k.id; };
  function save() {
    const k = keep();
    if (k.isNew) navigate(address(k.id), { replace: true, scroll: false });
    return k.id;
  }

  // ---- leaving: one question, however often it is tried ----
  const [leaving, setLeaving] = createSignal<{ go: () => void; stay?: () => void } | null>(null);
  let gone = false; // the question is answered: the browser does not ask again
  useBeforeLeave((e) => {
    if (e.defaultPrevented || !unsaved()) return;
    e.preventDefault();
    setLeaving({ go: () => e.retry(true) });
  });
  const answer = (what: 'save' | 'leave' | 'stay') => {
    const e = leaving();
    setLeaving(null);
    if (!e) return;
    if (what === 'stay') { e.stay?.(); return; }
    if (what === 'save') stay(keep());
    e.go();
  };
  /** The same question before the app loads again (another language, signing in): whether it may. */
  const mayLeave = () => (unsaved() ? new Promise<boolean>((done) => { setLeaving({ go: () => { gone = true; done(true); }, stay: () => done(false) }); }) : Promise.resolve(true));
  const unload = (e: BeforeUnloadEvent) => { if (unsaved() && !gone) e.preventDefault(); };

  const undo = () => { if (!shared()) history.undo(); }, redo = () => { if (!shared()) history.redo(); };
  /** set by the frame: what else the keys must leave alone (the solution is shown) */
  let quiet = () => false;
  const keys = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 's') e.preventDefault(); // never the browser's own dialog
    if (e.altKey || e.defaultPrevented && !(mod && k === 's') || overlayOpen()) return;
    const typing = e.target instanceof Element && !!e.target.closest('input:not([type="range"]), textarea, select');
    if (k === 's' && (mod || !typing)) { if (!e.repeat && saveable()) { save(); sfx('tap'); } return; }
    if (typing || quiet() || shared()) return;
    const act = k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' ? 'redo' : null;
    if (!act) return;
    e.preventDefault();
    if (act === 'undo' ? !history.canUndo() : !history.canRedo()) return;
    sfx('tap');
    if (act === 'undo') undo(); else redo();
  };
  addEventListener('keydown', keys);
  addEventListener('beforeunload', unload);
  onCleanup(() => { removeEventListener('keydown', keys); removeEventListener('beforeunload', unload); });

  return {
    id, shared, name, called,
    /** no step: Undo never brings a name back */
    rename: (n: string) => { if (!shared()) setName(n); },
    level: history.value, history, undo, redo,
    canUndo: () => !shared() && history.canUndo(), canRedo: () => !shared() && history.canRedo(),
    /** something would be lost: the dot on Save, the question before leaving */
    unsaved,
    /** Save does something */
    saveable, save,
    /** saves and plays it; the way back leads here */
    play() { const lid = shared() ? id()! : stay(keep()); navigate(`${o.path}/mine/${lid}`); },
    copy() { const lid = id(); if (lid) navigate(address(o.store.copy(lid, t('copyOf', { name: called() })))); },
    /** saves and shares it, for good */
    share: (author: string) => o.store.publish(save(), author),
    /** saves it and gives the address of its editor (signing in leaves the app and comes back there) */
    keepAddress: () => address(save()),
    /** the question before leaving is open */
    leaving: () => !!leaving(), answer, mayLeave,
    quietWhile: (f: () => boolean) => { quiet = f; },
  };
}
