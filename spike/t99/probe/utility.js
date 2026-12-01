/* eslint-disable */
const pump = process.argv.includes('--pump');
require(require('path').join(__dirname, 'common.js'))(
  pump ? 'utilityProcess+pump' : 'utilityProcess',
  pump
).then(
  (r) => process.parentPort.postMessage(r),
  (e) => process.parentPort.postMessage({ err: String(e) })
);
