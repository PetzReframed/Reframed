import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { parse } from "acorn";
import { playerProgram } from "../../web/petz/player/modules.js";

const entry = new URL("../../web/petz/player/player.js", import.meta.url);

test("the offline program includes each static dependency once and changes only its import paths", async t => {
  const files = new Map();
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(options.mode, "same-origin");
    assert.equal(options.redirect, "error");
    assert.ok(!files.has(url.href), url.pathname);
    assert.doesNotMatch(url.pathname, /\/native-lnz-lines-paint\.js$/, "The player draws prepared markings.");
    assert.ok(files.size < 64, "Check for extra game systems in the player graph.");
    const source = readFileSync(url, "utf8");
    files.set(url.href, source);
    return new Response(source);
  });
  const program = await playerProgram();
  assert.match(program, /^[A-Za-z0-9+/]+=*$/);
  const modules = JSON.parse(gunzipSync(Buffer.from(program, "base64")).toString("utf8"));
  assert.equal(modules.length, files.size);
  const seen = new Map();
  function check(url, index) {
    if (seen.has(url.href)) return assert.equal(index, seen.get(url.href));
    seen.set(url.href, index);
    const source = files.get(url.href);
    assert.ok(source, url.pathname);
    let imports = 0;
    const ast = parse(source, { sourceType: "module", ecmaVersion: "latest",
      onToken(token) { if (token.type.keyword === "import") imports++; } });
    assert.equal(imports, ast.body.filter(node => node.type === "ImportDeclaration").length,
      "Only static imports are supported in " + url.pathname);
    const paths = ast.body.filter(node => node.source).map(node => node.source);
    const parts = modules[index];
    assert.equal(parts.length, 2 * paths.length + 1, url.pathname);
    let at = 0;
    for (const [i, path] of paths.entries()) {
      assert.ok(parts[2 * i] === source.slice(at, path.start + 1), url.pathname);
      const child = parts[2 * i + 1];
      assert.ok(Number.isInteger(child) && child >= 0 && child < index, url.pathname);
      check(new URL(path.value, url), child);
      at = path.end - 1;
    }
    assert.ok(parts.at(-1) === source.slice(at), url.pathname);
  }
  check(entry, modules.length - 1);
  assert.equal(seen.size, modules.length);
});

test("the player packer refuses remote imports and cycles", async t => {
  const request = t.mock.method(globalThis, "fetch", () => new Response('import "https://example.invalid/code.js"'));
  await assert.rejects(playerProgram(), /Unexpected player module/);
  request.mock.mockImplementation(() => new Response('import "./player.js"'));
  await assert.rejects(playerProgram(), /Circular player import/);
  assert.equal(request.mock.callCount(), 2);
});
