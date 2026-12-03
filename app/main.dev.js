/* eslint global-require: off */

import './services/sentry/index';

import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron';
import usbDetect from 'usb-detection';
import process from 'process';
import MenuBuilder from './menu';
import { log } from './utils/log';
import { DEBUG_PROD, ENV_FLAVOR, IS_DEV, IS_PROD } from './constants/env';
import AppUpdate from './classes/AppUpdate';
import { PATHS } from './constants/paths';
import { settingsStorage } from './helpers/storageHelper';
import { AUTO_UPDATE_CHECK_FIREUP_DELAY } from './constants';
import { appEvents } from './utils/eventHandling';
import { bootLoader } from './helpers/bootHelper';
import { nonBootableDeviceWindow } from './helpers/createWindows';
import { APP_TITLE } from './constants/meta';
import { getWindowBackgroundColor } from './helpers/windowHelper';
import {
  APP_THEME_MODE_TYPE,
  DEVICE_TYPE,
  MTP_MODE,
  USB_HOTPLUG_EVENTS,
} from './enums';
import fileExplorerController from './data/file-explorer/controllers/FileExplorerController';
import { getEnablePrereleaseUpdatesSetting } from './helpers/settings';
import { getRemoteWindow } from './helpers/remoteWindowHelpers';
import { IpcEvents } from './services/ipc-events/IpcEventType';
import IpcEventService from './services/ipc-events/IpcEventHandler';
import { fileExistsSync } from './helpers/fileOps';
import { registerNavigationGuard } from './helpers/navigationGuard';
import { registerRendererRecovery } from './helpers/rendererRecovery';

const remote = getRemoteWindow();

const isSingleInstance = app.requestSingleInstanceLock();
let mainWindow = null;

if (IS_PROD) {
  const sourceMapSupport = require('source-map-support');

  sourceMapSupport.install();
}

if (IS_DEV || DEBUG_PROD) {
  require('electron-debug')();
}

/**
 * Checks whether device is ready to boot or not.
 * Here profile files are created if not found.
 * Resolves false rather than rejecting. The failure is logged with allowInProd
 * so it reaches stdout in a packaged build too: the log file is usually the
 * very thing that could not be created.
 */
async function bootTheDevice() {
  let failure = `Profile files could not be created or verified: ${PATHS.logFile}`;

  try {
    // For an existing installation
    if (bootLoader.quickVerify()) {
      return true;
    }

    // For a fresh installation
    await bootLoader.init();

    if (await bootLoader.verify()) {
      return true;
    }
  } catch (e) {
    failure = e;
  }

  log.error(failure, `main.dev -> bootTheDevice`, true, true);

  return false;
}

function fixSettings() {
  const { settingsFile } = PATHS;

  if (!fileExistsSync(settingsFile)) {
    return;
  }

  const settings = settingsStorage.getItems(['mtpMode']);

  if (!settings) {
    return;
  }

  // Legacy MTP mode is gone along with its mtp-cli binary, so an install that
  // persisted it is moved back to Kalam once.
  if (settings.mtpMode === MTP_MODE.legacy) {
    settingsStorage.setItems({
      mtpMode: MTP_MODE.kalam,
      wasForcedToToggleMtpModeForMinOsRequirement: false,
    });
  }
}

async function installExtensions() {
  const {
    default: installExtension,
    REDUX_DEVTOOLS,
    REACT_DEVELOPER_TOOLS,
  } = await import('electron-devtools-installer');

  const forceDownload = !!process.env.UPGRADE_EXTENSIONS;
  // installExtension's array form is a sequential chain that rejects at the
  // first failure; install independently so an unavailable extension costs
  // only itself.
  const install = (name, extension) =>
    installExtension(extension, { forceDownload }).catch((err) =>
      log.error(err, `main.dev -> installExtensions -> ${name}`)
    );

  return Promise.all([
    install('React Developer Tools', REACT_DEVELOPER_TOOLS),
    install('Redux DevTools', REDUX_DEVTOOLS),
  ]);
}

async function createWindow() {
  try {
    if (ENV_FLAVOR.allowDevelopmentEnvironment) {
      await installExtensions();
    }

    mainWindow = new BrowserWindow({
      title: `${APP_TITLE}`,
      center: true,
      show: false,
      minWidth: 880,
      minHeight: 640,
      titleBarStyle: 'hidden',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
      },
      backgroundColor: getWindowBackgroundColor(),
    });

    remote.enable(mainWindow.webContents);
    registerRendererRecovery(mainWindow);

    mainWindow?.loadURL(`${PATHS.loadUrlPath}`);

    mainWindow?.webContents?.on('did-finish-load', () => {
      if (!mainWindow) {
        throw new Error(`"mainWindow" is not defined`);
      }

      if (process.env.START_MINIMIZED) {
        mainWindow.minimize();
      } else {
        mainWindow.maximize();
        mainWindow.show();
        mainWindow.focus();
      }
    });

    mainWindow.onerror = (error) => {
      log.error(error, `main.dev -> mainWindow -> onerror`);
    };

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  } catch (e) {
    log.error(e, `main.dev -> createWindow`);
  }
}

if (IS_PROD) {
  process.on('uncaughtException', (error) => {
    log.error(error, `main.dev -> process -> uncaughtException`);
  });

  appEvents.on('error', (error) => {
    log.error(error, `main.dev -> appEvents -> error`);
  });

  ipcMain.removeAllListeners('ELECTRON_BROWSER_WINDOW_ALERT');
  ipcMain.on('ELECTRON_BROWSER_WINDOW_ALERT', (event, message, title) => {
    ipcMain.error(
      message,
      `main.dev -> ipcMain -> on ELECTRON_BROWSER_WINDOW_ALERT -> ${title}`
    );
    // eslint-disable-next-line no-param-reassign
    event.returnValue = 0;
  });
}

if (!isSingleInstance) {
  app.quit();
} else {
  try {
    app.on('second-instance', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) {
          mainWindow.restore();
        }

        mainWindow.focus();
      }
    });

    app.on('ready', () => {});
  } catch (e) {
    log.error(e, `main.dev -> second-instance`);
  }
}

IpcEventService.shared.start();
registerNavigationGuard();

app
  .whenReady()
  .then(async () => {
    // a second instance has already asked to quit; it shows nothing
    if (!isSingleInstance) {
      return;
    }

    // Neither quit handler is registered before this point: with only the
    // profile error window open, Electron's default quits the app when it is
    // closed, on macOS too, and there is no usb monitoring or device to dispose.
    if (!(await bootTheDevice())) {
      try {
        nonBootableDeviceWindow();
      } catch (e) {
        log.error(e, `main.dev -> nonBootableDeviceWindow`, true, true);
        app.quit();
      }

      return;
    }

    app.on('window-all-closed', () => {
      try {
        if (process.platform === 'darwin') {
          return;
        }

        app.quit();
      } catch (e) {
        log.error(e, `main.dev -> window-all-closed`);
      }
    });

    app.on('before-quit', async () => {
      fileExplorerController
        .dispose({
          deviceType: DEVICE_TYPE.mtp,
        })
        .catch((e) => {
          log.error(e, `main.dev -> before-quit`);
        });

      usbDetect.stopMonitoring();

      app.quitting = true;
    });

    // Boot.init() copies an upstream settings file into place on first launch,
    // so the legacy check has to wait for it or it misses that file.
    try {
      fixSettings();
    } catch (e) {
      log.error(e, `main.dev -> fixSettings`);
    }

    // eslint-disable-next-line promise/always-return
    try {
      await createWindow();

      // Builds are Developer ID signed and notarized, and the update feed
      // points at this fork, so the updater is on. The Settings toggles
      // decide whether it checks and downloads on its own.
      const appUpdaterEnable = true;

      const autoUpdateCheckSettings = settingsStorage.getItems([
        'enableBackgroundAutoUpdate',
        'enableAutoUpdateCheck',
      ]);

      const autoUpdateCheck =
        autoUpdateCheckSettings.enableAutoUpdateCheck !== false;
      const isPrereleaseUpdatesEnabled = getEnablePrereleaseUpdatesSetting();

      const autoAppUpdate = new AppUpdate({
        autoUpdateCheck,
        autoDownload:
          autoUpdateCheckSettings.enableBackgroundAutoUpdate !== false,
        allowPrerelease: isPrereleaseUpdatesEnabled === true,
      });

      autoAppUpdate.init();

      const menuBuilder = new MenuBuilder({
        mainWindow,
        autoAppUpdate,
        appUpdaterEnable,
      });

      menuBuilder.buildMenu();

      if (autoUpdateCheck && appUpdaterEnable) {
        setTimeout(() => {
          autoAppUpdate.checkForUpdates();
        }, AUTO_UPDATE_CHECK_FIREUP_DELAY);
      }

      // send attach and detach events to the renderer
      usbDetect.startMonitoring();

      usbDetect.on('add', (device) => {
        if (!mainWindow) {
          return;
        }

        mainWindow?.webContents?.send(IpcEvents.USB_HOTPLUG, {
          device: JSON.stringify(device),
          eventName: USB_HOTPLUG_EVENTS.attach,
        });
      });

      usbDetect.on('remove', (device) => {
        if (!mainWindow) {
          return;
        }

        mainWindow?.webContents?.send(IpcEvents.USB_HOTPLUG, {
          device: JSON.stringify(device),
          eventName: USB_HOTPLUG_EVENTS.detach,
        });
      });

      process.stdout.on('error', (err) => {
        if (err.code === 'EPIPE') {
          process.exit(0);
        }
      });
    } catch (e) {
      log.error(e, `main.dev -> whenReady`);
    }

    app.on('activate', async () => {
      // On macOS it's common to re-create a window in the app when the
      // dock icon is clicked and there are no other windows open.
      try {
        if (mainWindow === null) {
          await createWindow();
        }
      } catch (e) {
        log.error(e, `main.dev -> activate`);
      }
    });
  })
  .catch((e) => {
    log.error(e, `main.dev -> whenReady`);
  });

nativeTheme.on('updated', () => {
  const setting = settingsStorage.getItems(['appThemeMode']);

  // if the app theme is 'auto' and if the os theme has changed
  // then refresh the app theme
  if (setting.appThemeMode !== APP_THEME_MODE_TYPE.auto) {
    return;
  }

  if (!mainWindow) {
    return;
  }

  mainWindow?.webContents?.send('nativeThemeUpdated', {
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
  });
});
