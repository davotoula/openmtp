/* eslint-disable */
// t99 harness: loaded in OpenMTP's renderer over CDP. koffi.load of the app's own
// kalam path returns the same dlopen handle, so this shares the app's Go runtime,
// its container.dev, and the renderer's main-run-loop pump.
// The kit lives at <worktree>/spike/t99/harness, so the worktree is three levels up.
const W = require('path').resolve(__dirname, '..', '..', '..');
const koffi = require(`${W}/node_modules/koffi`);
const lib = koffi.load(`${W}/build/mac/bin/arm64/kalam-seg5.dylib`);
const cb = koffi.proto('void t99_cb_t(char*)');
const sig = {
  Initialize: 'void Initialize(t99_cb_t* d)',
  FetchDeviceInfo: 'void FetchDeviceInfo(t99_cb_t* d)',
  FetchStorages: 'void FetchStorages(t99_cb_t* d)',
  MakeDirectory: 'void MakeDirectory(char* j, t99_cb_t* d)',
  DeleteFile: 'void DeleteFile(char* j, t99_cb_t* d)',
  RenameFile: 'void RenameFile(char* j, t99_cb_t* d)',
  Walk: 'void Walk(char* j, t99_cb_t* d)',
  Dispose: 'void Dispose(t99_cb_t* d)',
  DownloadFiles:
    'void DownloadFiles(char* j, t99_cb_t* a, t99_cb_t* b, t99_cb_t* d)',
  UploadFiles:
    'void UploadFiles(char* j, t99_cb_t* a, t99_cb_t* b, t99_cb_t* d)',
};
const fns = {};
const fn = (n) => (fns[n] = fns[n] || lib.func(sig[n]));

function call(name, args) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const done = koffi.register(
      (r) => resolve({ name, ms: Date.now() - t0, out: JSON.parse(r) }),
      koffi.pointer(cb)
    );
    const params = args === undefined ? [done] : [JSON.stringify(args), done];
    fn(name).async(...params, (err) => {
      koffi.unregister(done);
      if (err) resolve({ name, ms: Date.now() - t0, napiError: String(err) });
    });
  });
}

function transfer(direction, args) {
  const name = direction === 'download' ? 'DownloadFiles' : 'UploadFiles';
  const t0 = Date.now();
  let last = null;
  let progressCount = 0;
  let firstProgressMs = null;
  return new Promise((resolve) => {
    const pre = koffi.register(() => {}, koffi.pointer(cb));
    const prog = koffi.register((r) => {
      progressCount += 1;
      if (firstProgressMs === null) firstProgressMs = Date.now() - t0;
      const j = JSON.parse(r);
      last = j.data
        ? {
            speed: j.data.speed,
            elapsedTime: j.data.elapsedTime,
            sent: j.data.bulkFileSize?.sent,
            total: j.data.bulkFileSize?.total,
            status: j.data.status,
          }
        : j;
    }, koffi.pointer(cb));
    const done = koffi.register(
      (r) =>
        resolve({
          name,
          wallMs: Date.now() - t0,
          firstProgressMs,
          progressCount,
          lastProgress: last,
          out: JSON.parse(r),
        }),
      koffi.pointer(cb)
    );
    fn(name).async(
      JSON.stringify({ preprocessFiles: false, ...args }),
      pre,
      prog,
      done,
      (err) => {
        koffi.unregister(pre);
        koffi.unregister(prog);
        koffi.unregister(done);
        if (err)
          resolve({ name, wallMs: Date.now() - t0, napiError: String(err) });
      }
    );
  });
}

const walk = (storageId, fullPath) =>
  call('Walk', {
    storageId,
    fullPath,
    recursive: false,
    skipDisallowedFiles: false,
    skipHiddenFiles: false,
  });
module.exports = { call, transfer, walk };
