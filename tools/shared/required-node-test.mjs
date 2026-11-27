import {resolve} from 'node:path';

// Run alongside the normal reporter. Node may emit a passing file wrapper
// when --test-name-pattern selected no actual tests.
export default async function* requiredNodeTest(events) {
  const pattern = process.env.REQUIRED_NODE_TEST;
  if (!pattern) throw new Error('REQUIRED_NODE_TEST must name a required test');
  const required = new RegExp(pattern);
  const missingFiles = new Set((process.env.REQUIRED_NODE_TEST_FILES || '').split('\n').filter(Boolean).map(file => resolve(file)));
  const outstanding = new Set((process.env.REQUIRED_NODE_TEST_EACH || '').split('\n').filter(Boolean).map(name => new RegExp(name)));
  const count = process.env.REQUIRED_NODE_TEST_COUNT;
  const noSkips = process.env.REQUIRED_NODE_TEST_NO_SKIPS === '1';
  if (count !== undefined && !/^[1-9][0-9]*$/.test(count)) throw new Error('Invalid REQUIRED_NODE_TEST_COUNT');
  let passed = 0;
  const skipped = [];
  for await (const {type, data} of events) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.file && resolve(data.name) === resolve(data.file)) continue;
    if (!required.test(data.name)) continue;
    const suite = data.details?.type === 'suite';
    if (data.skip || data.todo) {
      if (noSkips || !suite) skipped.push(data.name);
    } else if (type === 'test:pass' && !suite) {
      passed++;
      if (missingFiles.size && data.file) missingFiles.delete(resolve(data.file));
      for (const selector of outstanding) if (selector.test(data.name)) outstanding.delete(selector);
    }
  }
  for (const file of missingFiles) {
    process.exitCode = 1;
    yield `Missing required passing test in ${file}\n`;
  }
  for (const selector of outstanding) {
    process.exitCode = 1;
    yield `Missing required passing test matching ${selector}\n`;
  }
  if (count !== undefined && (passed !== Number(count) || skipped.length)) {
    process.exitCode = 1;
    yield `Expected ${count} passing tests matching /${pattern}/, saw ${passed}. Skipped: ${skipped.join(', ')}\n`;
  } else if (noSkips && skipped.length) {
    process.exitCode = 1;
    yield `Skipped or TODO required tests matching /${pattern}/: ${skipped.join(', ')}\n`;
  } else if (!passed) {
    process.exitCode = 1;
    yield `Missing required passing test matching /${pattern}/\n`;
  }
}
