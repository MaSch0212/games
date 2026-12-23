// Escape where dialogs lie over each other. The app's own first-start dialogs (sign-in, sound, a beta's notice, What's
// new) open over a game's, whatever the game shows by itself: its help, or the question before a level with much new.
import { stackOpen } from './ui/overlay';

const APP_DIALOGS = '.account-prompt, .sound-setup, .beta-notice, .whats-new';

/** Whether one of the app's own dialogs lies on top of the game's. */
export const appDialogOpen = () => !!document.querySelector(APP_DIALOGS);

/**
 * Whether a key press closes the help a game shows by itself (which marks its cards as seen): Escape, pressed anew. One
 * still held down from the dialog before does not, nor one meant for a dialog on top.
 */
export const closesHelp = (e: KeyboardEvent) => e.key === 'Escape' && !e.repeat && !appDialogOpen() && !stackOpen();
