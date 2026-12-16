import {appendFile} from 'node:fs/promises';
import {relative} from 'node:path';

// Keep failures in the job summary and only skips and TODOs in the JSONL artifact.
export default async function* componentSkips(events) {
  let skipped = 0, pending = 0, failed = 0;
  const failures = [];
  for await (const {type, data} of events) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (type === 'test:pass' && !data.skip && !data.todo) continue;
    const file = data.file ? relative(process.cwd(), data.file).split('\\').join('/') : null;
    if (!data.skip && !data.todo) {
      failed++;
      if (failures.length < 20) {
        const location = file ? file + (data.line ? ':' + data.line : '') + ' ' : '';
        failures.push((location + data.name).slice(0, 300).replace(/[\r\n]/g, ' '));
      }
      continue;
    }
    const status = data.skip ? 'skipped' : 'todo';
    if (data.skip) skipped++;
    else pending++;
    const reason = data.skip || data.todo;
    yield JSON.stringify({
      file,
      line: data.line ?? null,
      name: data.name,
      status,
      reason: typeof reason === 'string' ? reason : null,
    }) + '\n';
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    let summary = '';
    if (failed) {
      const rows = failures.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      summary = `\n### Node component failures (${failed})\n\n<pre>${rows}</pre>\n`;
      if (failed > failures.length) summary += `\nSee the step log for ${failed - failures.length} more.\n`;
    }
    summary += `\nNode component manifest: ${skipped} skipped, ${pending} TODO. See the component-skips artifact for individual records.\n`;
    await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  }
}
