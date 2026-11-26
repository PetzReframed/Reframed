import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

test('CI records the reasons for skipped and pending components and retains failed exit status', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'component-skips-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  const summary = join(cwd, 'summary.md');
  const report = join(cwd, 'skips.jsonl');
  writeFileSync(join(cwd, 'sample.test.mjs'), `import test from 'node:test';
test('ready', () => {});
test('art', {skip:'original artwork needed'}, () => {});
test.todo('planned');
test('broken', () => { throw Error('example'); });`);
  const env = {...process.env, GITHUB_STEP_SUMMARY:summary};
  delete env.NODE_TEST_CONTEXT;
  const reporter = new URL('../../tools/shared/node-component-skips.mjs', import.meta.url);
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
    '--test-reporter=' + reporter.href, '--test-reporter-destination=' + report, 'sample.test.mjs'],
    {cwd, env, encoding:'utf8', timeout:10000});
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /example/);
  const rows = readFileSync(report, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(rows.map(({name,status,reason})=>[name,status,reason]),
    [['art','skipped','original artwork needed'], ['planned','todo',null]]);
  assert.ok(rows.every(row => row.file === 'sample.test.mjs' && row.line > 0));
  assert.match(readFileSync(summary, 'utf8'), /1 skipped, 1 TODO/);
});
