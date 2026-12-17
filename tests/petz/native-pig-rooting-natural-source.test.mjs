import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {fileURLToPath, pathToFileURL} from 'node:url';

function prepareModules() {
  const root = mkdtempSync(join(tmpdir(), 'pig-rooting-'));
  after(() => rmSync(root, {recursive:true, force:true}));
  const folder = join(root, 'served');
  const prepare = fileURLToPath(new URL('./native-pig-rooting-natural-prepare.mjs', import.meta.url));
  execFileSync(process.execPath, [prepare, folder]);
  return folder;
}
const served = pathToFileURL(join(process.env.PIG_ROOTING_SERVED || prepareModules(), '/'));

test('all eight served module bodies parse as JavaScript modules', () => {
  const names = readdirSync(served);
  assert.equal(names.length, 8);
  for (const name of names) {
    const result = spawnSync(process.execPath, ['--check', '--input-type=module'], {
      input:readFileSync(new URL(name, served)), encoding:'utf8'
    });
    assert.equal(result.status, 0, name + result.stderr);
  }
});
test('actual served world wrapper forwards once and rejects abandoned/throwing parents',()=>{const source=readFileSync(new URL('native-world-update.js',served),'utf8'),a=source.indexOf('  function* updateTask(){'),b=source.indexOf('\n  function* pigNaturalOriginalUpdate()',a),wrapper=source.slice(a,b);assert.ok(a>=0&&b>a);for(const mode of['return','throw','abandon']){const events=[],receiver={},sentinel={},error=Error('native'),row={},c={globalThis:{__pigNaturalRooting:{worldBegin:()=>row,worldEnd:(r,done)=>{assert.equal(r,row);events.push(['end',done]);},fault:e=>{assert.equal(e,error);events.push(['fault']);},tick:()=>events.push(['tick'])}},pigNaturalOriginalUpdate:function*(){assert.equal(this,receiver);assert.equal(arguments[0],sentinel);events.push(['call']);const value=yield sentinel;if(mode==='throw')throw error;return value;}};vm.createContext(c);vm.runInContext(wrapper+'\nthis.run=updateTask;',c);const g=c.run.call(receiver,sentinel);assert.equal(g.next().value,sentinel);if(mode==='throw')assert.throws(()=>g.next(),e=>e===error);else if(mode==='abandon')g.return();else assert.equal(g.next(73).value,73);assert.equal(events.filter(e=>e[0]==='call').length,1);assert.equal(events.filter(e=>e[0]==='tick').length,Number(mode==='return'));assert.deepEqual(events.find(e=>e[0]==='end'),['end',mode==='return']);}});
