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

await runBrowserFileBackupCodecTests((name, run) => { test(name, run); }, (actual, expected) => {
  assert.equal(JSON.stringify(actual), JSON.stringify(expected));
}, assert.ok);
