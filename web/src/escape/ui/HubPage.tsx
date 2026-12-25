import { HubPage as Overview } from '../../shared/hub/Hub';
import { escape } from '.';

export const HubPage = () => <Overview game={escape} />;
