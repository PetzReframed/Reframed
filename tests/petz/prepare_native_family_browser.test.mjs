import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';

// Selected native Mate of the built parents; no natural-pairing claim.
// The unchanged shared fixture verifies the actual save and a fresh native
// catalog/Case reload before these isolated browser inputs are published.
test('prepare native pregnancy for public browser family acceptance',async context=>{
 let saved;
 // check_browser_native_family.py (a Python browser check) takes this mother: the built pair (the male cat and the
 // female Siamese, tests/petz/test-pets.js) makes her, and pregnancy.json gives her name.
 await runNativeOriginalPregnancyReload(context,async(_owners,pregnancy,completion)=>{
  saved={...pregnancy,bytes:pregnancy.bytes.slice()};return completion;
 });
 assert.ok(saved,'the built parents generated and restored the pregnancy');
 const name=BUILT_PETS.femaleCat.name;
 const directory=new URL('../../local/browser-family-input/',import.meta.url);
 await mkdir(directory,{recursive:true});
 await writeFile(new URL(name+'.pet',directory),saved.bytes);
 const metadata={scope:'selected native Mate; no natural pairing claim',name,offspringCount:saved.offspringCount,conceptionTime:saved.conceptionTime,bytes:saved.bytes.length,sha256:createHash('sha256').update(saved.bytes).digest('hex')};
 await writeFile(new URL('pregnancy.json',directory),JSON.stringify(metadata));
 context.diagnostic(JSON.stringify(metadata));
});
