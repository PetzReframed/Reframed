import {appendFile} from 'node:fs/promises';
import {relative} from 'node:path';

// The ordinary reporter prints test results; this second reporter writes one
// machine-readable record per actual skip or TODO in the component manifest.
export default async function* componentSkips(events) {
  let skipped = 0, pending = 0;
  for await (const {type, data} of events) {
    if ((type !== 'test:pass' && type !== 'test:fail') || (!data.skip && !data.todo)) continue;
    const status = data.skip ? 'skipped' : 'todo';
    if (data.skip) skipped++;
    else pending++;
    const reason = data.skip || data.todo;
    yield JSON.stringify({
      file: data.file ? relative(process.cwd(), data.file).split('\\').join('/') : null,
      line: data.line ?? null,
      name: data.name,
      status,
      reason: typeof reason === 'string' ? reason : null,
    }) + '\n';
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `\nNode component manifest: ${skipped} skipped, ${pending} TODO. See the component-skips artifact for individual records.\n`);
  }
}
