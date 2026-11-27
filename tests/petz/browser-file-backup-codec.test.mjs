import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const suiteUrl = new URL("./browser-file-backup.test.js", import.meta.url);
const routes = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === suiteUrl.href && specifier.startsWith("/")) {
      return next(new URL(`../../web${specifier}`, import.meta.url).href);
    }
    return next(specifier);
  },
});

let runBrowserFileBackupCodecTests;
try {
  ({ runBrowserFileBackupCodecTests } = await import(suiteUrl));
} finally {
  routes.deregister();
}

const cases = new Map();
await runBrowserFileBackupCodecTests((name, run) => {
  assert.ok(!cases.has(name), `Duplicate backup check: ${name}`);
  cases.set(name, run);
}, assert.deepEqual, assert.ok);
assert.equal(cases.size, 8, "Expected eight distinct backup codec checks");
for (const [name, run] of cases) test(name, run);
