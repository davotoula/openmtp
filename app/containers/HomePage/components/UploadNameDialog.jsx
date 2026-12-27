import React, { Fragment, PureComponent } from 'react';
import { withStyles } from '@material-ui/core/styles';
import Button from '@material-ui/core/Button';
import DialogContentText from '@material-ui/core/DialogContentText';
import {
  Confirm as ConfirmDialog,
  Notification as NotificationDialog,
  ProgressBar as ProgressBarDialog,
} from '../../../components/DialogBox';
import { mixins } from '../../../styles/js';
import {
  KALAM_MAX_NAME_CHARACTERS,
  MAX_NAME_BYTES,
} from '../../../utils/uploadNames';

const styles = (theme) => ({
  names: {
    display: 'block',
    marginTop: 12,
    // long names have no spaces to break at
    overflowWrap: 'anywhere',
  },
  name: {
    display: 'block',
    marginTop: 4,
  },
  btnNegative: {
    ...mixins({ theme }).btnNegative,
  },
});

/**
 * The dialogs of the name check that runs before an upload to the device:
 * a progress dialog while a slow check runs, then a block or a warning.
 * onClose(true) uploads, onClose(false) cancels.
 */
class UploadNameDialog extends PureComponent {
  _handleCancel = () => {
    const { onClose } = this.props;

    onClose(false);
  };

  _renderBody(message, { count, examples }) {
    const { classes: styles } = this.props;
    const more = count - examples.length;

    return (
      <Fragment>
        {message}
        <span className={styles.names}>
          {examples.map(({ relativePath, characters, bytes }) => (
            <span key={relativePath} className={styles.name}>
              {`${relativePath} (${characters} characters, ${bytes} bytes)`}
            </span>
          ))}
          {more > 0 && (
            <span className={styles.name}>{`… and ${more} more`}</span>
          )}
        </span>
      </Fragment>
    );
  }

  render() {
    const { classes: styles, scanning, result, onClose } = this.props;

    if (result?.blocked.count > 0) {
      return (
        <NotificationDialog
          trigger
          fullWidthDialog
          maxWidthDialog="sm"
          titleText="Names too long to upload"
          bodyText={
            <DialogContentText>
              {this._renderBody(
                `In Kalam mode a file or folder name can have at most ${KALAM_MAX_NAME_CHARACTERS} characters, extension included. Nothing was uploaded. Shorten these names and try again:`,
                result.blocked
              )}
            </DialogContentText>
          }
          onClickHandler={this._handleCancel}
        />
      );
    }

    if (result?.tooManyBytes.count > 0) {
      return (
        <ConfirmDialog
          trigger
          fullWidthDialog
          maxWidthDialog="sm"
          titleText="Names may be too long for the phone"
          bodyText={this._renderBody(
            `Android phones usually allow at most ${MAX_NAME_BYTES} bytes in a file or folder name, and characters other than plain English letters and digits take 2 to 4 bytes each. Uploading these may stall or fail. Shorten them first, or upload anyway:`,
            result.tooManyBytes
          )}
          btnNegativeText="Cancel"
          btnPositiveText="Upload Anyway"
          focusNegativeBtn
          onClickHandler={onClose}
        />
      );
    }

    return (
      <ProgressBarDialog
        trigger={scanning}
        fullWidthDialog
        maxWidthDialog="xs"
        titleText="Checking file and folder names…"
        values={[{ variant: 'indeterminate' }]}
      >
        <Button onClick={this._handleCancel} className={styles.btnNegative}>
          Cancel
        </Button>
      </ProgressBarDialog>
    );
  }
}

export default withStyles(styles)(UploadNameDialog);
