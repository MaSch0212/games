// Before changes are lost: save them, lose them or stay. The way back, Escape and the browser's own back lead here
// (`useEditor` asks), and never the browser's message.
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { t } from './strings';
import './leave-dialog.css';

/** `name`: '' for a new level without one. */
export const LeaveDialog = (props: { name: string; onAnswer: (what: 'save' | 'leave' | 'stay') => void }) => (
  <Dialog class="ui-leave" role="alertdialog" label={t('leaveTitle')} title={t('leaveTitle')} text="start" cross={false} onClose={() => props.onAnswer('stay')}
    actions={<>
      <Button kind="gold" icon="save" ref={(el) => { el.dataset.autofocus = ''; }} onClick={() => props.onAnswer('save')}>{t('saveLeave')}</Button>
      <Button class="ui-leave-lose" icon="trash-2" onClick={() => props.onAnswer('leave')}>{t('leave')}</Button>
      <Button icon="pencil" sfx="close" onClick={() => props.onAnswer('stay')}>{t('keep')}</Button>
    </>}>
    {props.name.trim() ? t('leaveText', { name: props.name.trim() }) : t('leaveTextNew')}
  </Dialog>
);
