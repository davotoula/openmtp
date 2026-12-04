/* eslint-disable */
// t99 round 4: Q7 overlap (listings during a transfer) and Q8 connect latency.
const fs = require('fs');
const cp = require('child_process');
const KIT = '/Users/david/code/openmtp-worktrees/t99-imagecapture/spike/t99';
const h = require(`${KIT}/harness/harness.js`);
const WORK = '/var/folders/92/4l_glbs576bbz6tslfw5c67c0000gn/T/t99-sitting';
const SID = 65537;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errOf = (r) => r.refused || r.napiError || r.out?.error || '';
const killDaemons = () => {
  for (const n of ['ptpcamerad', 'mscamerad-xpc']) {
    try {
      cp.execFileSync('pkill', ['-9', '-x', n]);
    } catch {
      /* none running */
    }
  }
};

async function overlap(label, direction = 'upload') {
  const base = `/OpenMTP-t99-test/${label}`;
  await h.call('MakeDirectory', { storageId: SID, fullPath: base });
  const down = `${WORK}/files/down/${label}`;
  fs.rmSync(down, { recursive: true, force: true });
  fs.mkdirSync(down, { recursive: true });
  if (direction === 'download') {
    await h.transfer('upload', {
      storageId: SID,
      sources: [`${WORK}/files/up/mid-40m.bin`],
      destination: base,
    });
  }
  const t =
    direction === 'upload'
      ? h.transfer('upload', {
          storageId: SID,
          sources: [`${WORK}/files/up/big-1g.bin`],
          destination: base,
        })
      : h.transfer('download', {
          storageId: SID,
          sources: [`${base}/mid-40m.bin`],
          destination: down,
        });
  const listings = [];
  let done = false;
  t.then(() => {
    done = true;
  });
  await sleep(direction === 'upload' ? 3000 : 100);
  for (let i = 0; i < 6 && !done; i += 1) {
    const s = Date.now();
    const r = await Promise.race([
      h.walk(SID, i % 2 ? base : '/'),
      sleep(30000).then(() => ({ timeout: true })),
    ]);
    listings.push({
      i,
      ms: Date.now() - s,
      during: !done,
      err: r.timeout ? 'TIMEOUT 30s' : errOf(r),
      n: r.out?.data?.length,
    });
    await sleep(1000);
  }
  const tr = await t;
  const after = await h.walk(SID, base);
  const files = (after.out?.data || []).map((x) => `${x.name}:${x.size}`);
  let sizeOk = null;
  if (direction === 'download') {
    const p = `${down}/mid-40m.bin`;
    sizeOk = fs.existsSync(p) && fs.statSync(p).size === 41943040;
  }
  // cleanup: remove the 1 GiB upload, keep the folder
  if (direction === 'upload')
    await h.call('DeleteFile', {
      storageId: SID,
      files: [`${base}/big-1g.bin`],
    });
  return {
    label,
    direction,
    transfer: { err: errOf(tr), wallMs: tr.wallMs },
    listings,
    filesAfter: files,
    sizeOk,
  };
}

async function latency(transport, runs = 3) {
  const out = [];
  for (let i = 1; i <= runs; i += 1) {
    await h.call('Dispose');
    await sleep(2000);
    const s = Date.now();
    if (transport === 'libusb') killDaemons();
    const init = await h.call('Initialize');
    const st = await h.call('FetchStorages');
    const w = await h.walk(SID, '/');
    out.push({
      run: i,
      totalMs: Date.now() - s,
      initMs: init.ms,
      storagesMs: st.ms,
      walkMs: w.ms,
      err: errOf(init) || errOf(st) || errOf(w),
      n: w.out?.data?.length,
    });
  }
  return out;
}

module.exports = { overlap, latency };
