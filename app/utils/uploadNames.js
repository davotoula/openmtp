import { promises as fs } from 'fs';
import { basename, dirname, join, relative } from 'path';
import { MTP_MODE } from '../enums';

// ext4 and f2fs, the filesystems of Android internal storage, cap a name at
// 255 bytes. An SD card (exFAT) counts differently, so this is a warning.
export const MAX_NAME_BYTES = 255;

// go-mtpfs encodeStr counts code points plus a terminator and rejects more
// than 254, part way through a batch. Kalam only, so this blocks up front.
export const KALAM_MAX_NAME_CHARACTERS = 253;

export const MAX_NAME_EXAMPLES = 3;

// The name as the filesystem returned it, without normalization: kalam does
// none either, so these are the bytes that reach the phone.
export const getUploadNameIssue = (name, mtpMode) => {
  const bytes = Buffer.byteLength(name, 'utf8');
  const characters = Array.from(name).length;
  const blocked =
    mtpMode === MTP_MODE.kalam && characters > KALAM_MAX_NAME_CHARACTERS;

  if (!blocked && bytes <= MAX_NAME_BYTES) {
    return null;
  }

  return { blocked, bytes, characters };
};

// Yields the source and everything beneath it, the way kalam's upload walk
// sees them: symlinks are skipped, never followed, at any level. Only one
// directory is open at a time.
async function* walkUploadPaths(source, signal) {
  const stats = await fs.lstat(source);

  if (stats.isSymbolicLink()) {
    return;
  }

  yield source;

  const directories = stats.isDirectory() ? [source] : [];

  while (directories.length > 0 && !signal.aborted) {
    const directory = directories.pop();

    // eslint-disable-next-line no-await-in-loop
    for await (const entry of await fs.opendir(directory)) {
      if (signal.aborted) {
        return;
      }

      if (!entry.isSymbolicLink()) {
        const entryPath = join(directory, entry.name);

        yield entryPath;

        if (entry.isDirectory()) {
          directories.push(entryPath);
        }
      }
    }
  }
}

const addIssue = (group, example) => {
  group.count += 1; // eslint-disable-line no-param-reassign

  if (group.examples.length < MAX_NAME_EXAMPLES) {
    group.examples.push(example);
  }
};

/**
 * Checks the name of every item an upload of `sources` would create on the
 * device. Never throws: a source that cannot be read is listed in `errors`
 * and the rest are still checked, so a failed check cannot stop an upload.
 *
 * Each example is { relativePath, bytes, characters }, its path relative to
 * the folder holding the selected item, so a nested name shows where it is.
 */
export const checkUploadNames = async (sources, mtpMode, signal) => {
  const result = {
    blocked: { count: 0, examples: [] },
    tooManyBytes: { count: 0, examples: [] },
    errors: [],
  };

  for (const source of sources) {
    if (signal.aborted) {
      break;
    }

    try {
      // eslint-disable-next-line no-await-in-loop
      for await (const itemPath of walkUploadPaths(source, signal)) {
        const issue = getUploadNameIssue(basename(itemPath), mtpMode);

        if (issue) {
          const { blocked, bytes, characters } = issue;

          addIssue(blocked ? result.blocked : result.tooManyBytes, {
            relativePath: relative(dirname(source), itemPath),
            bytes,
            characters,
          });
        }
      }
    } catch (error) {
      result.errors.push({ source, error });
    }
  }

  return result;
};
