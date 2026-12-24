// The achievements over all games.
import type { Achievements, Def } from './store';
import { t } from './strings';
import { signedIn } from '../shared/account';

const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);

export const GLOBAL_DEFS: Def[] = [
  {
    id: 'global.hunter', game: 'global', group: 'global', icon: 'trophy',
    tiers: [{ medal: 'bronze', goal: 10 }, { medal: 'silver', goal: 30 }, { medal: 'gold', goal: 60 }],
    title: () => t('hunter.title'), text: (n) => t('hunter.text', { n: fmt(n) }),
  },
  {
    id: 'global.everywhere', game: 'global', group: 'global', icon: 'monitor-smartphone',
    tiers: [{ medal: 'bronze', goal: 2 }, { medal: 'silver', goal: 3 }],
    title: () => t('everywhere.title'), text: (n) => t('everywhere.text', { n: fmt(n) }),
  },
];

export function registerGlobal(a: Achievements) {
  a.registerGlobal({
    defs: GLOBAL_DEFS,
    values: (defs, earned, devices) => ({
      // medals earned in the games (the ones over all games do not count themselves)
      'global.hunter': defs.reduce((n, d) => n + earned(d.id), 0),
      'global.everywhere': devices > 1 || signedIn() ? devices : 0, // (played signed in: without an account not even this one counts)
    }),
  });
}
