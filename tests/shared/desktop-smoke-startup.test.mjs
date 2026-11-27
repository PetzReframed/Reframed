import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const smoke = readFileSync(new URL('../../desktop/src/smoke.js', import.meta.url), 'utf8');

async function runStartup(bootstrapError) {
  let start, failure, polls = 0, measured = false;
  const window = {isSecureContext: true, addEventListener(_, callback) { start = callback; }};
  window.top = window;
  const location = {pathname: '/petz/', replace(href) { failure = new URL(href, 'http://localhost').searchParams.get('error'); }};
  const document = {querySelector(selector) {
    if (selector.startsWith('script')) return {src: 'http://localhost/releases/app.js'};
    if (selector.startsWith('#bootstrap-status')) return bootstrapError ? {textContent: bootstrapError} : null;
    if (selector === '[data-game-view]' && polls >= 2) return {getBoundingClientRect() {
      measured = true;
      return {left: 0, top: 0, width: 1024, height: 742};
    }};
    return null;
  }};
  const fixtureGame = {get applicationSession() {
    return polls ? {snapshot: () => ({phase: 'playing', application: {tick: polls}})} : null;
  }};
  async function fetch(path) {
    if (path === '/api/runtime-config') return {ok: true, json: () => ({rehoming: {enabled: true}})};
    if (path.endsWith('/manifest.json')) return {json: () => ({bytes: {files: [{file: 'asset.bin', size: 16}]}})};
    if (path.endsWith('/asset.bin')) return {status: 206, headers: {get: () => 'bytes 0-15/16'}, arrayBuffer: () => new ArrayBuffer(16)};
    throw Error('Reached desktop resources check');
  }
  runInNewContext(smoke.replace('await import(script.src)', 'fixtureGame'), {
    window, document, location, fixtureGame, URL, fetch, innerWidth: 1024, innerHeight: 742,
    setTimeout(resolve) { if (++polls > 3) throw Error('Unexpected wait'); resolve(); },
  });
  await start();
  return {failure, measured, polls};
}

test('installed Petz checks the frame after delayed mount and advancing gameplay', async () => {
  assert.deepEqual(await runStartup(), {failure: 'Error: Reached desktop resources check', measured: true, polls: 2});
});

test('a bootstrap failure before mount reports the game error', async () => {
  assert.deepEqual(await runStartup('Game configuration unavailable'), {
    failure: 'Error: Game configuration unavailable', measured: false, polls: 0,
  });
});
