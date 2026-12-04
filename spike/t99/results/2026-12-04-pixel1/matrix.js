/* eslint-disable */
// t99 round 4 operation matrix. Loaded in the app renderer over CDP; every phone write
// goes through harness.js, whose guard confines it to /OpenMTP-t99-test/.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const KIT = '/Users/david/code/openmtp-worktrees/t99-imagecapture/spike/t99';
const h = require(`${KIT}/harness/harness.js`);
const WORK = '/var/folders/92/4l_glbs576bbz6tslfw5c67c0000gn/T/t99-sitting';
const UP = `${WORK}/files/up`;
const SID = 65537;

const sha = (p) =>
  crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const short = (o) => JSON.stringify(o).slice(0, 240);
const ok = (r) =>
  r && !r.refused && !r.napiError && r.out && r.out.error === '';
const verdict = (r) =>
  ok(r)
    ? 'pass'
    : r.refused
    ? `REFUSED ${r.refused}`
    : r.napiError
    ? `napi ${r.napiError}`
    : `${r.out?.errorType}: ${r.out?.error}`;

async function run(label) {
  const base = `/OpenMTP-t99-test/${label}`;
  const down = `${WORK}/files/down/${label}`;
  fs.rmSync(down, { recursive: true, force: true });
  fs.mkdirSync(down, { recursive: true });
  const rows = [];
  const row = (op, r, extra = {}) =>
    rows.push({ op, result: verdict(r), ms: r?.ms ?? r?.wallMs, ...extra });

  // Listings
  let r = await h.walk(SID, '/');
  row('list root', r, { n: r.out?.data?.length });
  // Deep folder: descend the first sub-folder up to 5 levels from /Android
  let p = '/Android';
  let depth = 0;
  let last = null;
  while (depth < 5) {
    last = await h.walk(SID, p);
    if (!ok(last)) break;
    const sub = (last.out.data || []).find((x) => x.isFolder);
    if (!sub) break;
    p = sub.path;
    depth += 1;
  }
  row('list deep folder', last, { path: p, depth, n: last?.out?.data?.length });

  // Scratch folders
  r = await h.call('MakeDirectory', {
    storageId: SID,
    fullPath: '/OpenMTP-t99-test',
  });
  row('mkdir /OpenMTP-t99-test (may already exist)', r);
  r = await h.call('MakeDirectory', { storageId: SID, fullPath: base });
  row(`mkdir ${base}`, r);

  // Uploads
  for (const f of ['small-1k.bin', 'mid-40m.bin', 'zero-0b.bin']) {
    r = await h.transfer('upload', {
      storageId: SID,
      sources: [`${UP}/${f}`],
      destination: base,
    });
    row(`upload ${f}`, r, { speed: r.lastProgress?.speed });
  }
  r = await h.walk(SID, base);
  row('list scratch after upload', r, {
    files: (r.out?.data || []).map((x) => `${x.name}:${x.size}`),
  });

  // Downloads (round-trip integrity)
  for (const f of ['small-1k.bin', 'mid-40m.bin', 'zero-0b.bin']) {
    r = await h.transfer('download', {
      storageId: SID,
      sources: [`${base}/${f}`],
      destination: down,
    });
    const local = `${down}/${f}`;
    const same = fs.existsSync(local) && sha(local) === sha(`${UP}/${f}`);
    row(`download ${f}`, r, {
      speed: r.lastProgress?.speed,
      sha256Match: same,
      size: fs.existsSync(local) ? fs.statSync(local).size : null,
    });
  }

  // Rename and delete, inside the scratch folder
  r = await h.call('RenameFile', {
    storageId: SID,
    fullPath: `${base}/small-1k.bin`,
    newFileName: 'small-1k-renamed.bin',
  });
  row('rename small-1k.bin', r);
  r = await h.call('DeleteFile', {
    storageId: SID,
    files: [`${base}/zero-0b.bin`],
  });
  row('delete zero-0b.bin', r);
  r = await h.walk(SID, base);
  row('list scratch after rename+delete', r, {
    files: (r.out?.data || []).map((x) => `${x.name}:${x.size}`),
  });
  return rows;
}

async function throughput(label, runs = 3) {
  const base = `/OpenMTP-t99-test/${label}`;
  const down = `${WORK}/files/down/${label}-tp`;
  const rows = [];
  await h.call('MakeDirectory', {
    storageId: SID,
    fullPath: '/OpenMTP-t99-test',
  });
  await h.call('MakeDirectory', { storageId: SID, fullPath: base });
  for (let i = 1; i <= runs; i += 1) {
    let r = await h.transfer('upload', {
      storageId: SID,
      sources: [`${UP}/big-1g.bin`],
      destination: base,
    });
    rows.push({
      dir: 'up',
      run: i,
      result: verdict(r),
      wallMs: r.wallMs,
      speed: r.lastProgress?.speed,
    });
    fs.rmSync(down, { recursive: true, force: true });
    fs.mkdirSync(down, { recursive: true });
    r = await h.transfer('download', {
      storageId: SID,
      sources: [`${base}/big-1g.bin`],
      destination: down,
    });
    const local = `${down}/big-1g.bin`;
    rows.push({
      dir: 'down',
      run: i,
      result: verdict(r),
      wallMs: r.wallMs,
      speed: r.lastProgress?.speed,
      size: fs.existsSync(local) ? fs.statSync(local).size : null,
    });
    r = await h.call('DeleteFile', {
      storageId: SID,
      files: [`${base}/big-1g.bin`],
    });
    rows.push({ dir: 'cleanup', run: i, result: verdict(r) });
  }
  fs.rmSync(down, { recursive: true, force: true });
  return rows;
}

module.exports = { run, throughput, sha, short };
