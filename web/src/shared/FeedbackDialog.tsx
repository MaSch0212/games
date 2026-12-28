// The feedback dialog (shared/feedback.ts): a bug or a change, in the player's words, what is sent along, and that all
// of it is public. Mounted once (FeedbackHost, App.tsx). What was typed stays until it is sent, also when it is closed.
import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { signInEnabled, username } from './account';
import { about, closeFeedback, MAX_TEXT, MAX_TITLE, sendFeedback, type About, type Answer, type Kind } from './feedback';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { Button } from './ui/Button';
import { Choice } from './ui/Choice';
import { Dialog } from './ui/Dialog';
import { Pim } from './ui/Pim';
import { TextField } from './ui/TextField';
import './feedback.css';

const { t } = createI18n({
  en: {
    title: 'Feedback', kind: 'What is it?', bug: 'Something is broken', change: 'I have an idea',
    name: 'In one line', nameBug: 'What went wrong?', nameChange: 'What would you like?',
    text: 'More about it', textBug: 'What did you do, and what happened then?', textChange: 'What would be better with it?',
    along: 'What is sent along', played: 'The level and what you played',
    public: 'Everyone can read this on GitHub, for good.', as: 'It is posted there as “{name}”.', anonymous: 'It is posted there without your name.', care: 'Please don’t write anything personal.',
    cancel: 'Cancel', send: 'Post publicly', sending: 'Posting…', again: 'Try again',
    offline: 'No connection. Your text stays here until you try again.', much: 'That was a lot of feedback at once. Your text stays here, please try again later.', failed: 'That did not work. Your text stays here, please try again in a moment.',
    thanks: 'Thank you!', thanksText: 'Your feedback has arrived. You find it in the settings under {tab}, where you also see what becomes of it.', account: 'Account', general: 'General', see: 'See it on GitHub', done: 'Done',
  },
  de: {
    title: 'Feedback', kind: 'Worum geht es?', bug: 'Etwas ist kaputt', change: 'Ich habe eine Idee',
    name: 'In einer Zeile', nameBug: 'Was ist schiefgegangen?', nameChange: 'Was wünschst du dir?',
    text: 'Mehr dazu', textBug: 'Was hast du gemacht, und was ist dann passiert?', textChange: 'Was wäre damit besser?',
    along: 'Was mitgeschickt wird', played: 'Das Level und was du gespielt hast',
    public: 'Das kann auf GitHub jeder lesen, dauerhaft.', as: 'Es steht dort unter dem Namen „{name}“.', anonymous: 'Es steht dort ohne deinen Namen.', care: 'Bitte schreib nichts Persönliches.',
    cancel: 'Abbrechen', send: 'Öffentlich posten', sending: 'Wird gepostet…', again: 'Erneut versuchen',
    offline: 'Keine Verbindung. Dein Text bleibt hier, bis du es noch einmal versuchst.', much: 'Das war viel Feedback auf einmal. Dein Text bleibt hier, versuch es bitte später noch einmal.', failed: 'Das hat nicht geklappt. Dein Text bleibt hier, versuch es bitte gleich noch einmal.',
    thanks: 'Danke!', thanksText: 'Dein Feedback ist angekommen. Du findest es in den Einstellungen unter {tab}. Dort siehst du auch, was daraus wird.', account: 'Konto', general: 'Allgemein', see: 'Auf GitHub ansehen', done: 'Fertig',
  },
});

const [kind, setKind] = createSignal<Kind>('bug');
const [title, setTitle] = createSignal(''), [text, setText] = createSignal('');

export const FeedbackHost = () => <Show when={about()} keyed>{(a) => <FeedbackDialog about={a} onClose={closeFeedback} />}</Show>;

function FeedbackDialog(props: { about: About; onClose: () => void }) {
  const [busy, setBusy] = createSignal(false);
  const [answer, setAnswer] = createSignal<Answer | null>(null);
  const failed = () => { const a = answer(); return a && !a.ok ? a.why : null; };
  const ready = () => !busy() && !!title().trim();
  let open = true;
  onCleanup(() => { open = false; });
  async function send() {
    if (!ready()) return;
    setBusy(true); setAnswer(null);
    const a = await sendFeedback(kind(), title(), text(), props.about);
    if (a.ok) { setTitle(''); setText(''); }
    if (!open) return;
    setBusy(false); setAnswer(a);
  }
  const is = (key: string) => t(`${key}${kind() === 'bug' ? 'Bug' : 'Change'}`);
  /** The fields may leave no room for it: it is brought into view. */
  const Failed = (p: { why: string }) => {
    let el!: HTMLParagraphElement;
    onMount(() => el.scrollIntoView?.({ block: 'nearest' }));
    return <p class="feedback-failed" role="alert" ref={el}><Icon name="alert" class="ui-i" /><span>{t(p.why)}</span></p>;
  };
  const Thanks = (p: { url: string }) => (
    <Dialog label={t('thanks')} title={t('thanks')} picture={<Pim size={120} mood="happy" />} cross={false} onClose={props.onClose}
      actions={<>
        <Show when={p.url}><a class="ui-btn ui-raised ui-pill feedback-see" href={p.url} target="_blank" rel="noopener"><Icon name="logo-github" class="ui-i" /><span class="ui-btn-text">{t('see')}</span></a></Show>
        <Button kind="gold" sfx="close" ref={(el) => { el.dataset.autofocus = ''; }} onClick={() => props.onClose()}>{t('done')}</Button>
      </>}>
      <p role="status">{t('thanksText', { tab: t(signInEnabled() ? 'account' : 'general') })}</p>
    </Dialog>
  );
  return (
    <Show when={!answer()?.ok} fallback={<Thanks url={(answer() as { url: string }).url} />}>
      <Dialog class="feedback" width={480} label={t('title')} title={t('title')} text="start" veil={false} onClose={busy() ? undefined : props.onClose}
        actions={<>
          <Button sfx="close" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</Button>
          <Button kind="gold" icon={failed() ? 'rotate-ccw' : 'megaphone'} disabled={!ready()} onClick={() => void send()}>{t(busy() ? 'sending' : failed() ? 'again' : 'send')}</Button>
        </>}>
        <div class="feedback-in">
          <Choice label={t('kind')} wide gold value={kind()} onChange={setKind} options={[{ id: 'bug', name: t('bug'), icon: 'alert' }, { id: 'change', name: t('change'), icon: 'lightbulb' }]} />
          <TextField label={t('name')} placeholder={is('name')} value={title()} max={MAX_TITLE} disabled={busy()} onInput={setTitle} />
          <TextField label={t('text')} placeholder={is('text')} lines={4} value={text()} max={MAX_TEXT} disabled={busy()} onInput={setText} />
          <p class="feedback-public"><Icon name="info" class="ui-i" /><span><b>{t('public')}</b> {username() ? t('as', { name: username() }) : t('anonymous')} {t('care')}</span></p>
          <Show when={failed()}>{(why) => <Failed why={why()} />}</Show>
          <details class="feedback-along">
            <summary><Icon name="chevron-right" class="ui-i" />{t('along')}</summary>
            <dl lang="en"><For each={props.about.details}>{([name, value]) => <><dt>{name}</dt><dd>{value}</dd></>}</For></dl>
            <Show when={props.about.state}><strong>{t('played')}</strong><pre tabIndex={0} aria-label={t('played')}>{props.about.state}</pre></Show>
          </details>
        </div>
      </Dialog>
    </Show>
  );
}
