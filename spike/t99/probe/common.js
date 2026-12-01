/* eslint-disable */
// Shared by main.js (main process), index.html (renderer) and utility.js (utilityProcess).
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const koffi = require(path.join(ROOT, 'node_modules', 'koffi'));
const lib = koffi.load(path.join(__dirname, 'probe.dylib'));
const mq = lib.func('int probe_main_queue(int)');
const ic = lib.func('int probe_ic_browser(int)');
const pump = lib.func('int probe_pump()');
const a = (f, ...x) =>
  new Promise((res, rej) => f.async(...x, (e, r) => (e ? rej(e) : res(r))));
// mainQueueFromWorker: 1 = a block dispatched to the GCD main queue ran within 3 s, 0 = timed out.
// icBrowserResult: device count + 1 once ICDeviceBrowser finished enumerating, 0 = timed out (10 s).
module.exports = async function run(where, withPump) {
  let timer = null;
  let pumps = 0;
  let pumpRet = null;
  if (withPump)
    timer = setInterval(() => {
      pumpRet = pump();
      pumps++;
    }, 1);
  const mainQueue = await a(mq, 3000);
  const t0 = Date.now();
  const browser = await a(ic, 10000);
  const icMs = Date.now() - t0;
  if (timer) clearInterval(timer);
  return {
    where,
    withPump,
    mainQueueFromWorker: mainQueue,
    icBrowserResult: browser,
    icMs,
    pumps,
    pumpRet,
  };
};
