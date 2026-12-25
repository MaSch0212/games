// The settings, in four tabs: what everyone sets once, Pim's wardrobe, the account (while the server offers signing in)
// and the player's own statistics. The same on their page and over a level. Everything works at once.
import { createMemo, Match, Switch } from 'solid-js';
import { signInEnabled } from '../shared/account';
import { SignInNotice } from '../shared/account-ui';
import { AppPage, useAppTab, type AppPageProps } from '../shared/page/AppPage';
import { ask } from '../shared/ui/Question';
import { AccountTab } from './AccountTab';
import { General } from './General';
import { PimTab } from './PimTab';
import { StatsTab } from './StatsTab';
import { t } from './strings';
import './settings.css';

export function SettingsPage(props: AppPageProps) {
  const [tab, setTab] = useAppTab('settings', 'general', { over: props.over });
  const tabs = createMemo(() => [
    { id: 'general', name: t('general'), icon: 'settings' },
    { id: 'pim', name: t('pim'), icon: 'shirt' },
    ...(signInEnabled() ? [{ id: 'account', name: t('account'), icon: 'user-round' }] : []),
    { id: 'statistics', name: t('statistics'), icon: 'clock' },
  ]);
  // what follows the first "-" belongs to the tab: #statistics-crates is the statistics of one game
  const cut = () => { const at = tab().indexOf('-'); return at < 0 ? [tab(), ''] : [tab().slice(0, at), tab().slice(at + 1)]; };
  const open = () => (tabs().some((x) => x.id === cut()[0]) ? cut()[0] : 'general');
  /** Asked before the app loads again, when that ends what is played. */
  const sure = async () => (props.sure ? props.sure() : !props.unsaved?.() || ask({ title: t('endRun'), text: t('endRunText'), yes: t('endRunYes'), no: t('endRunNo') }));
  return (
    <AppPage page="settings" tabs={tabs()} tab={open()} onTab={setTab} over={props.over}>
      <SignInNotice />
      <Switch>
        <Match when={open() === 'general'}><General sure={sure} /></Match>
        <Match when={open() === 'pim'}><PimTab /></Match>
        <Match when={open() === 'account'}><AccountTab sure={sure} /></Match>
        <Match when={open() === 'statistics'}><StatsTab over={!!props.over} game={cut()[1]} onGame={(id) => setTab(id ? `statistics-${id}` : 'statistics')} /></Match>
      </Switch>
    </AppPage>
  );
}
