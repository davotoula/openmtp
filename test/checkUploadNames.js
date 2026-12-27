// Run with: NODE_ENV=test node -r @babel/register test/checkUploadNames.js
import { strict as assert } from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { MTP_MODE } from '../app/enums';
import {
  MAX_NAME_EXAMPLES,
  checkUploadNames,
  getUploadNameIssue,
} from '../app/utils/uploadNames';

const { kalam, legacy } = MTP_MODE;
const modes = [kalam, legacy];

const ascii = (length) => `${'a'.repeat(length - 4)}.txt`;
// 249 bytes of CJK plus 6 of ASCII: 255 bytes.
const cjk255 = `${'文'.repeat(83)}a.webm`;
const cjk256 = `${'文'.repeat(83)}ab.webm`;

const testNameRules = () => {
  modes.forEach((mode) => {
    // At the byte limit: fine.
    assert.equal(getUploadNameIssue(cjk255, mode), null);

    // One byte over: a warning in both modes, never a block.
    assert.deepEqual(getUploadNameIssue(cjk256, mode), {
      blocked: false,
      bytes: 256,
      characters: 90,
    });

    // Outside the BMP: two UTF-16 units each, counted as one character.
    assert.deepEqual(getUploadNameIssue('😀'.repeat(64), mode), {
      blocked: false,
      bytes: 256,
      characters: 64,
    });

    // At the character limit: fine.
    assert.equal(getUploadNameIssue(ascii(253), mode), null);

    // Mixed: 253 characters, 255 bytes.
    assert.equal(getUploadNameIssue(`${'a'.repeat(252)}文`, mode), null);
  });

  // 254 and 255 ASCII characters pass the byte limit but go-mtpfs rejects
  // them, so kalam blocks them and legacy lets them through.
  [254, 255].forEach((length) => {
    assert.deepEqual(getUploadNameIssue(ascii(length), kalam), {
      blocked: true,
      bytes: length,
      characters: length,
    });
    assert.equal(getUploadNameIssue(ascii(length), legacy), null);
  });

  // Mixed: 254 characters, 255 bytes.
  const mixed254 = `${'a'.repeat(253)}Ω`;

  assert.equal(getUploadNameIssue(mixed254, kalam).blocked, true);
  assert.equal(getUploadNameIssue(mixed254, legacy), null);

  // Over both limits: a block in kalam, a warning in legacy.
  const cjk254 = `${'文'.repeat(250)}.txt`;

  assert.deepEqual(getUploadNameIssue(cjk254, kalam), {
    blocked: true,
    bytes: 754,
    characters: 254,
  });
  assert.equal(getUploadNameIssue(cjk254, legacy).blocked, false);

  // The basename is what counts, not a path leading to it.
  assert.equal(getUploadNameIssue('short.txt', kalam), null);
};

const testWalk = async (root) => {
  const { signal } = new AbortController();
  const selected = join(root, 'selected');
  const nested = join(selected, 'one', 'two');

  await fs.mkdir(nested, { recursive: true });
  await fs.writeFile(join(nested, cjk256), '');
  await fs.writeFile(join(nested, cjk255), '');

  // A long-named symlink, to a file and to a folder, is not uploaded, and a
  // symlink back up the tree must not loop.
  await fs.symlink(join(nested, cjk255), join(selected, `${cjk255}x`));
  await fs.symlink(nested, join(selected, '文'.repeat(90)));
  await fs.symlink(selected, join(nested, 'loop'));

  // A selected item that is itself a long-named symlink is skipped too.
  const linkSource = join(root, `${'文'.repeat(90)}.link`);

  await fs.symlink(nested, linkSource);

  const nestedResult = await checkUploadNames(
    [selected, linkSource],
    legacy,
    signal
  );

  assert.deepEqual(nestedResult, {
    blocked: { count: 0, examples: [] },
    tooManyBytes: {
      count: 1,
      examples: [
        {
          relativePath: join('selected', 'one', 'two', cjk256),
          bytes: 256,
          characters: 90,
        },
      ],
    },
    errors: [],
  });

  // The selected item's own name is checked, relative to its parent.
  const longFolder = join(root, '文'.repeat(86));

  await fs.mkdir(longFolder);
  const selectedResult = await checkUploadNames([longFolder], kalam, signal);

  assert.equal(selectedResult.tooManyBytes.count, 1);
  assert.equal(
    selectedResult.tooManyBytes.examples[0].relativePath,
    '文'.repeat(86)
  );

  // Four hits: every one is counted, only three are kept as examples. Blocks
  // and warnings are kept apart.
  await fs.writeFile(join(nested, ascii(254)), '');
  await fs.writeFile(join(nested, `b${cjk256}`), '');
  await fs.writeFile(join(selected, `c${cjk256}`), '');
  await fs.writeFile(join(selected, `d${cjk256}`), '');

  const batch = await checkUploadNames([selected], kalam, signal);

  assert.equal(batch.blocked.count, 1);
  assert.equal(batch.blocked.examples[0].characters, 254);
  assert.equal(batch.tooManyBytes.count, 4);
  assert.equal(batch.tooManyBytes.examples.length, MAX_NAME_EXAMPLES);

  const legacyBatch = await checkUploadNames([selected], legacy, signal);

  assert.equal(legacyBatch.blocked.count, 0);
  assert.equal(legacyBatch.tooManyBytes.count, 4);
};

const testFailOpen = async (root) => {
  const { signal } = new AbortController();
  const missing = join(root, 'missing');
  const readable = join(root, cjk256);

  await fs.mkdir(root);
  await fs.writeFile(readable, '');

  // A source that is gone, or an undefined path (a Finder drop on this
  // Electron), is reported in errors and does not stop the other sources.
  const result = await checkUploadNames(
    [missing, undefined, readable],
    kalam,
    signal
  );

  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0].source, missing);
  assert.equal(result.errors[0].error.code, 'ENOENT');
  assert.equal(result.errors[1].source, undefined);
  assert.equal(result.tooManyBytes.count, 1);

  // Nothing readable at all: no issues, so the upload goes ahead.
  const nothing = await checkUploadNames([missing], kalam, signal);

  assert.equal(nothing.blocked.count + nothing.tooManyBytes.count, 0);
  assert.equal(nothing.errors.length, 1);

  // An aborted check stops without reading anything.
  const aborted = new AbortController();

  aborted.abort();
  const abortedResult = await checkUploadNames(
    [readable],
    kalam,
    aborted.signal
  );

  assert.equal(abortedResult.tooManyBytes.count, 0);
};

const run = async () => {
  testNameRules();

  const root = await fs.mkdtemp(join(tmpdir(), 'openmtp-upload-names-'));

  try {
    await testWalk(join(root, 'walk'));
    await testFailOpen(join(root, 'fail-open'));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }

  console.info('checkUploadNames: all passed');
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
