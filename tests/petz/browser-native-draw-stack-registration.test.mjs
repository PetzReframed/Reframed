import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {parse} from 'acorn';
import {allocateNativeAutomaticBytes} from '../../web/shared/native-runtime-memory.js';

const hooks = ['RegionAdd', 'SurfaceLine', 'BallzDrawOrder', 'FilledCircle', 'ThinCircle', 'ThickCircle'];
const source = readFileSync(new URL('../../web/petz/browser-native-application.js', import.meta.url), 'utf8');
const module = parse(source, {ecmaVersion:'latest', sourceType:'module'});
const startup = module.body.find(node => node.declaration?.id?.name === 'createBrowserNativeApplication').declaration;
const automatic = startup.params[0].left.properties.find(property => property.key.name === 'automaticBytes').value;
assert.equal(automatic.right.name, 'allocateNativeAutomaticBytes');

// Execute the production registration statements, including any later generic
// loop that also binds these names. No game imports, assets or DOM are needed.
const statements = startup.body.body.filter(node => {
  if (node.type === 'ForOfStatement' && node.right.type === 'ArrayExpression')
    return node.right.elements.some(element => hooks.includes(element?.value));
  const expression = source.slice(node.start, node.end);
  return hooks.some(hook => expression.includes('getNative' + hook + 'StackBytes'));
});
const register = new Function('world', 'automaticBytes', 'allocateNativeAutomaticBytes',
  '"use strict";\n' + statements.map(node => source.slice(node.start, node.end)).join('\n'));

test('browser startup retains the standard allocation identity after generic draw stack registration', () => {
  const world = {};
  register(world, allocateNativeAutomaticBytes, allocateNativeAutomaticBytes);
  for (const hook of hooks) assert.equal(world['getNative' + hook + 'StackBytes'], allocateNativeAutomaticBytes, hook);
  // A neighbor from the same late registration loop also ran.
  assert.deepEqual(world.getNativeBallzIrisStackBytes(3), new Uint8Array(3));
});

test('browser startup keeps injected draw stack providers on their original wrapper path', () => {
  const world = {}, calls = [];
  function injected(size) {
    assert.equal(this, undefined);
    calls.push(size);
    return new Uint8Array(size).fill(0xa5);
  }
  register(world, injected, allocateNativeAutomaticBytes);
  for (let i = 0; i < hooks.length; i++) {
    const name = 'getNative' + hooks[i] + 'StackBytes';
    assert.notEqual(world[name], injected);
    assert.deepEqual(world[name](i+1), new Uint8Array(i+1).fill(0xa5));
  }
  assert.deepEqual(calls, hooks.map((_,i)=>i+1));
});
