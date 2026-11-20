import {resolve} from 'node:path';

// Run alongside the normal reporter. Node may emit a passing file wrapper
// when --test-name-pattern selected no actual tests.
export default async function* requiredNodeTest(events) {
  const pattern = process.env.REQUIRED_NODE_TEST;
  if (!pattern) throw new Error('REQUIRED_NODE_TEST must name a required test');
  const required = new RegExp(pattern);
  let passed = false;
  for await (const {type, data} of events) {
    if (type !== 'test:pass' || data.skip || data.todo || data.details?.type === 'suite') continue;
    if (data.file && resolve(data.name) === resolve(data.file)) continue;
    if (required.test(data.name)) passed = true;
  }
  if (!passed) {
    process.exitCode = 1;
    yield `Missing required passing test matching /${pattern}/\n`;
  }
}
