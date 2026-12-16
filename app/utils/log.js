import clp from 'console-log-plus';
import os, { EOL } from 'os';
import { IS_PROD } from '../constants/env';
import { APP_NAME, APP_VERSION } from '../constants/meta';
import { PATHS } from '../constants/paths';
import { appendFileAsync } from '../helpers/fileOps';
import { dateTimeUnixTimestampNow } from './date';
import { getDeviceInfo } from '../helpers/deviceInfo';
import { isEmpty } from './funcs';
import { getMtpModeSetting } from '../helpers/settings';
import { settingsStorageForLog } from '../helpers/storageHelper';
import { redactHomeDirectory } from '../helpers/logs';
import { isConsoleError } from './errors';
import { getMachineId } from '../helpers/identifiers';

const { logFile } = PATHS;

export const log = {
  printBoundary(char = '═', length = 70, allowInProd = false) {
    if (IS_PROD && !allowInProd) {
      return;
    }

    let output = char;

    for (let i = 0; i < length; i += 1) {
      output += char;
    }

    console.info(output);
  },
  info(e, title = ``, logError = false, allowInProd = false) {
    this.doLog(e, title, null, logError, false);

    if (IS_PROD && !allowInProd) {
      return;
    }

    if (!isEmpty(title)) {
      try {
        clp({
          color: 'white',
          background: 'green',
          message: title,
        });
      } catch (_) {
        console.info(title);
      }
    }

    if (!isEmpty(e)) {
      try {
        clp({
          color: 'blue',
          message: e,
        });
      } catch (_) {
        console.info(e);
      }
    }
  },

  /**
   *
   * @param e - error
   * @param title - Title
   * @param logError - should log the error to the log file
   * @param allowInProd - display the error in production
   */
  error(e, title = `Log`, logError = true, allowInProd = false) {
    this.doLog(e, title, null, logError, true);

    if (IS_PROD && !allowInProd) {
      return;
    }

    if (!isEmpty(title)) {
      try {
        clp({
          color: 'white',
          background: 'red',
          message: title,
        });
      } catch (_) {
        console.error(title);
      }
    }

    try {
      clp({
        color: 'red',
        message: e,
      });
    } catch (_) {
      console.error(e);
    }
  },

  /**
   * Never throws: a failure while building the entry is printed with
   * console.error instead of reaching the caller (appendFileAsync reports its
   * own write errors).
   *
   * @param {any} e - error
   * @param {string|null} title
   * @param {string|null}  customError
   * @param {boolean} logError - should log the error to the log file
   * @param {boolean} isError - is an error or info
   */ doLog(
    e,
    title = null,
    customError = null,
    logError = true,
    isError = true
  ) {
    if (logError === false) {
      return null;
    }

    try {
      const sectionSeperator = `=============================================================`;

      const logType = isError ? `Error` : `Info`;
      let err = `${logType} title: ${title}${EOL}${logType} body: ${EOL}${e?.toString()}${EOL}`;

      // if [e] is an Instance of Error then stringify it
      if (isConsoleError(e)) {
        err += `${logType} Stacktrace: ${EOL}${JSON.stringify(e.stack)}${EOL}`;
      }

      if (!isEmpty(customError)) {
        err += `Custom ${logType}: ${customError?.toString()}${EOL}`;
      }

      // [Privacy] redact home directory path from the error log
      err = redactHomeDirectory(err);

      let _deviceInfoStrigified = '';
      const deviceInfo = getDeviceInfo();
      const mtpMode = getMtpModeSetting(settingsStorageForLog);
      const uuid = getMachineId();

      if (!isEmpty(deviceInfo)) {
        Object.keys(deviceInfo).forEach((a) => {
          const item = deviceInfo[a];

          _deviceInfoStrigified += `${a}: ${item}${EOL}`;
        });
      }

      const _date = `Date Time: ${dateTimeUnixTimestampNow({
        monthInletters: true,
      })}`;
      const _appInfo = `${EOL}App Name: ${APP_NAME}${EOL}App Version: ${APP_VERSION}${EOL}UUID: ${uuid}`;
      const _mtpMode = `${EOL}MTP Mode: ${mtpMode}`;
      const _osInfo = `OS type: ${os.type()} / OS Platform: ${os.platform()} / OS Release: ${os.release()}`;
      const _error = `${sectionSeperator}${EOL}${_appInfo}${EOL}${_mtpMode}${EOL}${_date}${EOL}${_osInfo}${EOL}${_deviceInfoStrigified}${logType}: ${err}${EOL}${sectionSeperator}${EOL}`;

      appendFileAsync(logFile, _error);
    } catch (logFailure) {
      // Not log.error: the logger is what failed, and calling it again would
      // re-enter the same failure.
      console.error(
        logFailure,
        `log.doLog could not write the entry "${title}"`
      );
    }
  },
};
