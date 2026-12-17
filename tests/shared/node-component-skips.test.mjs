import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import componentSkips from '../../tools/shared/node-component-skips.mjs';

test('CI records the reasons for skipped and pending components and retains failed exit status', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'component-skips-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  const summary = join(cwd, 'summary.md');
  const report = join(cwd, 'skips.jsonl');
  writeFileSync(join(cwd, 'sample.test.mjs'), `import test from 'node:test';
test('ready', () => {});
test('art', {skip:'original artwork needed'}, () => {});
test.todo('planned');
test('broken <case> & input', () => { throw Error('example'); });`);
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
  const text = readFileSync(summary, 'utf8');
  assert.match(text, /1 skipped, 1 TODO/);
  assert.match(text, /sample\.test\.mjs:5 broken &lt;case&gt; &amp; input/);
  assert.doesNotMatch(text, /example/);
});

test('CI bounds the summary even when entire component files fail', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'component-failures-'));
  const summary = join(cwd, 'summary.md');
  const previous = process.env.GITHUB_STEP_SUMMARY;
  t.after(() => {
    if (previous === undefined) delete process.env.GITHUB_STEP_SUMMARY;
    else process.env.GITHUB_STEP_SUMMARY = previous;
    rmSync(cwd, {recursive:true, force:true});
  });
  process.env.GITHUB_STEP_SUMMARY = summary;
  const events = Array.from({length:22}, (_, i) => ({
    type:'test:fail', data:{file:join(process.cwd(), 'suite-' + i + '.mjs'), name:'x'.repeat(500)}
  }));
  assert.deepEqual(await Array.fromAsync(componentSkips(events)), []);
  const text = readFileSync(summary, 'utf8');
  assert.match(text, /Node component failures \(22\)/);
  assert.match(text, /suite-19\.mjs/);
  assert.doesNotMatch(text, /suite-20\.mjs|x{301}/);
  assert.match(text, /2 more/);
});
