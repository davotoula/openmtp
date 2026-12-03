import { app, dialog } from 'electron';
import { APP_NAME } from '../constants/meta';
import { log } from '../utils/log';

// The kalam kernel runs inside the main window's renderer, so a native crash in
// it (libusb, the Go runtime) takes the whole renderer down. Without a handler
// the window stays black and the Dock keeps showing the last transfer progress.
// This reloads the window and says what happened.

// More crashes than this within the window means the renderer is crashing on
// load, so reloading again would loop: stop and offer to quit instead.
const MAX_CRASHES = 3;
const CRASH_WINDOW_MS = 60 * 1000;

/**
 * Decide whether a renderer that is gone should be reloaded.
 *
 * @param {string} reason - details.reason from 'render-process-gone'
 * @param {number[]} recentCrashTimes - earlier crash times (ms), oldest first
 * @param {number} now - current time (ms)
 * @returns {'ignore'|'reload'|'give-up'}
 */
export const decideRendererRecovery = (reason, recentCrashTimes, now) => {
  if (reason === 'clean-exit') {
    return 'ignore';
  }

  const crashesInWindow = recentCrashTimes.filter(
    (time) => now - time < CRASH_WINDOW_MS
  ).length;

  // + 1 counts the crash being handled now.
  return crashesInWindow + 1 >= MAX_CRASHES ? 'give-up' : 'reload';
};

const RELOADED_DETAIL =
  'If a transfer was running, it was interrupted. This can happen when the phone disconnects in the middle of a transfer. Check that the phone is connected and unlocked, then start the transfer again.';

const GIVE_UP_DETAIL = `The window stopped ${MAX_CRASHES} times within a minute, so it was not reloaded again. Quit and reopen ${APP_NAME}.`;

/**
 * Reload [win] when its renderer process crashes or is killed.
 *
 * @param {Electron.BrowserWindow} win - the window to watch
 */
export const registerRendererRecovery = (win) => {
  const crashTimes = [];

  win.webContents.on('render-process-gone', (_, details) => {
    const now = Date.now();
    const decision = decideRendererRecovery(details.reason, crashTimes, now);

    if (decision === 'ignore' || win.isDestroyed()) {
      return;
    }

    crashTimes.push(now);

    log.error(
      `reason: ${details.reason}, exitCode: ${details.exitCode}, decision: ${decision}`,
      `rendererRecovery -> render-process-gone`,
      true,
      true
    );

    // The renderer cannot clear the Dock progress it set any more.
    win.setProgressBar(-1);

    if (decision === 'give-up') {
      dialog
        .showMessageBox(win, {
          type: 'error',
          message: `${APP_NAME} stopped unexpectedly`,
          detail: GIVE_UP_DETAIL,
          buttons: ['Quit'],
        })
        .then(() => app.quit())
        .catch((e) => log.error(e, `rendererRecovery -> give-up dialog`));

      return;
    }

    win.webContents.reload();

    dialog
      .showMessageBox(win, {
        type: 'warning',
        message: `${APP_NAME} stopped unexpectedly and was reloaded`,
        detail: RELOADED_DETAIL,
        buttons: ['OK'],
      })
      .catch((e) => log.error(e, `rendererRecovery -> reloaded dialog`));
  });
};
