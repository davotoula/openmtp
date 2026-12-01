/* eslint-disable */
// Runs the probe in all hosts, unpumped and pumped:
//   main process, renderer (hidden window), renderer (visible), renderer+pump, utilityProcess, utilityProcess+pump
// usage (from the worktree root): node_modules/.bin/electron spike/t99/probe --user-data-dir=$T99_WORK/probe-ud
const path = require('path');
const { app, BrowserWindow, ipcMain, utilityProcess } = require('electron');
const EXPECTED = 6;
const out = [];
const done = (r) => {
  out.push(r);
  console.log('RESULT', JSON.stringify(r));
  if (out.length === EXPECTED) app.quit();
};
app.whenReady().then(() => {
  require(path.join(__dirname, 'common.js'))('main', false).then(done, (e) =>
    done({ where: 'main', err: String(e) })
  );
  ipcMain.on('r', (_e, r) => done(r));
  const wp = { nodeIntegration: true, contextIsolation: false };
  new BrowserWindow({ show: false, webPreferences: wp }).loadFile(
    path.join(__dirname, 'index.html')
  );
  new BrowserWindow({ show: true, webPreferences: wp }).loadFile(
    path.join(__dirname, 'index.html'),
    { hash: 'visible' }
  );
  new BrowserWindow({ show: false, webPreferences: wp }).loadFile(
    path.join(__dirname, 'index.html'),
    { hash: 'pump' }
  );
  utilityProcess.fork(path.join(__dirname, 'utility.js')).on('message', done);
  utilityProcess
    .fork(path.join(__dirname, 'utility.js'), ['--pump'])
    .on('message', done);
  setTimeout(() => {
    console.log('TIMEOUT', JSON.stringify(out));
    app.quit();
  }, 60000);
});
