import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

test('required named tests accept real passes and reject empty, skipped, todo and failed selections', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'required-node-test-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  writeFileSync(join(cwd, 'sample.test.mjs'), `
    import {test, suite} from 'node:test';
    test('plays the WAV', () => {});
    test.skip('missing WAV fixture', () => {});
    test.todo('future WAV');
    suite('WAV suite', () => { test('unrelated child', () => {}); });
    test('broken WAV', () => { throw new Error('playback failed'); });
  `);
  const reporter = new URL('../../tools/shared/required-node-test.mjs', import.meta.url).href;
  // Node sets this marker in test workers to suppress recursive CLI discovery.
  // The child exercises the same standalone --test invocation as the workflow.
  const cliEnv = {...process.env};
  delete cliEnv.NODE_TEST_CONTEXT;
  function run(selection, required = selection) {
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap',
      '--test-reporter-destination=stdout', '--test-reporter=' + reporter,
      '--test-reporter-destination=stderr', '--test-name-pattern=' + selection, 'sample.test.mjs'],
    {cwd, env:{...cliEnv, REQUIRED_NODE_TEST:required}, encoding:'utf8', timeout:10000,
      maxBuffer:256 * 1024});
    assert.ifError(result.error);
    return result;
  }
  const ok = run('plays the WAV');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /ok \d+ - plays the WAV/, ok.stderr);
  for (const required of ['absent', 'sample.test.mjs', 'missing WAV fixture', 'future WAV', 'WAV suite']) {
    const result = run(required);
    assert.equal(result.status, 1, required);
    assert.match(result.stderr, /Missing required passing test/);
  }
  const skippedInGroup = run('plays the WAV|missing WAV fixture', 'missing WAV fixture');
  assert.equal(skippedInGroup.status, 1);
  assert.match(skippedInGroup.stdout, /ok \d+ - plays the WAV/);
  const failed = run('plays the WAV|broken WAV', 'plays the WAV');
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /playback failed/);
});
