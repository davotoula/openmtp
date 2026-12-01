/* eslint-disable */
// Shows that a Go c-shared library sees only the exec-time environment.
// build: (cd spike/t99/probe/envprobe && go build -buildmode=c-shared -o envprobe.dylib .)
// run:   GOMTPFS_FORCE_IMAGECAPTURE=1 node spike/t99/probe/envprobe/t.js
const path = require('path');
const koffi = require(path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'node_modules',
  'koffi'
));
const f = koffi
  .load(path.join(__dirname, 'envprobe.dylib'))
  .func('const char* GetForce()');
console.log('inherited from shell:', f());
process.env.GOMTPFS_FORCE_IMAGECAPTURE = '0';
console.log('after process.env edit to 0:', f());
