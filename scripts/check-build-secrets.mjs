import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Check every generated file for a synthetic private credential. */
export async function checkBuildSecrets(directory, canary) {
  if (!canary || canary.length < 16) {
    throw new Error('A synthetic canary of at least 16 characters is required');
  }
  for (const required of ['index.html', 'panel/index.html']) {
    if (!(await stat(path.join(directory, required))).isFile()) {
      throw new Error(`Missing build output: ${required}`);
    }
  }
  const needle = Buffer.from(canary);
  const matches = [];
  let files = 0;
  async function visit(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (entry.isFile()) {
        files++;
        if ((await readFile(file)).includes(needle)) {
          matches.push(
            path.relative(directory, file).replaceAll(canary, '[redacted]'),
          );
        }
      }
    }
  }
  await visit(directory);
  return { files, matches };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const { files, matches } = await checkBuildSecrets(
      path.resolve(process.argv[2] || 'dist'),
      process.env.PANORAMA_SECRET_CANARY,
    );
    if (matches.length) {
      console.error(
        'Private credential canary found in build outputs:',
        matches,
      );
      process.exitCode = 1;
    } else {
      console.log(
        `Checked ${files} build files for the private credential canary.`,
      );
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
