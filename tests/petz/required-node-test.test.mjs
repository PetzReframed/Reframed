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
  function run(selection, required = selection, count, noSkips, file = 'sample.test.mjs', each) {
    const files = Array.isArray(file) ? file : [file];
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap',
      '--test-reporter-destination=stdout', '--test-reporter=' + reporter,
      '--test-reporter-destination=stderr', ...(selection ? ['--test-name-pattern=' + selection] : []), ...files],
    {cwd, env:{...cliEnv, REQUIRED_NODE_TEST:required, REQUIRED_NODE_TEST_COUNT:count, REQUIRED_NODE_TEST_NO_SKIPS:noSkips, REQUIRED_NODE_TEST_EACH:each, REQUIRED_NODE_TEST_FILES:files.join('\n')}, encoding:'utf8', timeout:10000,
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
  const group = 'plays the WAV|missing WAV fixture';
  assert.equal(run('plays the WAV', 'plays the WAV', '1').status, 0);
  const incomplete = run(group, group, '1');
  assert.match(incomplete.stderr, /Skipped: missing WAV fixture/);
  assert.equal(incomplete.status, 1);
  assert.equal(run('plays the WAV', 'plays the WAV', '2').status, 1);
  const whole = 'whole.test.mjs', passes = "test('first example', () => {}); test('another example', () => {});";
  function runWhole(tests) {
    writeFileSync(join(cwd, whole), "import {test, suite} from 'node:test';\n" + tests);
    return run(undefined, '.+', undefined, '1', whole);
  }
  const wholePass = runWhole(passes);
  assert.equal(wholePass.status, 0, wholePass.stderr);
  const companion = 'companion.test.mjs';
  writeFileSync(join(cwd, companion), "import {test} from 'node:test'; test('other suite', () => {});");
  const together = run(undefined, '.+', undefined, '1', [whole, companion]);
  assert.equal(together.status, 0, together.stderr);
  writeFileSync(join(cwd, companion), '');
  const emptyCompanion = run(undefined, '.+', undefined, '1', [whole, companion]);
  assert.equal(emptyCompanion.status, 1);
  assert.match(emptyCompanion.stderr, /Missing required passing test in .*companion\.test\.mjs/);
  assert.equal(run('example', 'example', undefined, '1', whole, '^first\n^another').status, 0);
  writeFileSync(join(cwd, companion), "import {test} from 'node:test'; test('named interaction', () => {}); test.skip('new interaction', () => {});");
  const authored = run(undefined, '.+', undefined, '1', companion, '^named interaction$\n.+');
  assert.equal(authored.status, 1);
  assert.match(authored.stderr, /Skipped or TODO required tests.*new interaction/);
  const absent = run('example', 'example', undefined, '1', whole, '^first\n^missing');
  assert.equal(absent.status, 1);
  assert.match(absent.stderr, /Missing required passing test matching \/\^missing\//);
  for (const [name, declaration] of [
    ['missing fixture', "test.skip('missing fixture', () => {});"],
    ['future fixture', "test.todo('future fixture');"],
    ['failing TODO', "test('failing TODO', {todo: true}, () => { throw new Error('not implemented'); });"],
    ['skipped suite', "suite.skip('skipped suite', () => { test('would run', () => {}); });"],
  ]) {
    const forbidden = runWhole(passes + '\n' + declaration);
    assert.equal(forbidden.status, 1, name);
    assert.ok(forbidden.stderr.includes(name), forbidden.stderr);
  }
  const empty = runWhole('');
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /Missing required passing test/);
  assert.equal(run(undefined, '.+', undefined, '1', 'missing.test.mjs').status, 1);
  const failed = run('plays the WAV|broken WAV', 'plays the WAV');
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /playback failed/);
});
