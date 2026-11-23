// Pets for browser checks that import a pet file, made here by the port's own adoption path instead of read from a
// saved file: tests/petz/native-built-pet-fixture.js buildNativePet (Sprite_Adpt insertion, Adopt Now, the save it
// writes). Each pet after the first is adopted with the one before it already living in the home (the fixture's
// housemate), so two pets built together have IDs of their own, as a player's second pet does.
//
//   node tests/petz/build-test-pets.mjs OUT_DIR '<spec JSON>' ['<spec JSON>' ...]
//
// A spec is buildNativePet's: {name, species, breed, sex, age, lnzSeed, pigsBunnies, ...}. OUT_DIR/<name>.pet is
// written for each, and one JSON line is printed: [{name, file, sha256, bytes}, ...]. The same specs give the same
// choices (sex, age, look seed). The one thing an adoption draws from the machine is the new pet's GUID
// (UuidCreate, browser-uuid-platform.js, 16 bytes at three places of the file): here it is drawn from a fixed
// stream, so the same specs give the same bytes on every run.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {buildNativePet,nativeBuiltPetAvailable} from './native-built-pet-fixture.js';

const [directory,...specs]=process.argv.slice(2);
if(!directory||!specs.length){console.error('usage: node tests/petz/build-test-pets.mjs OUT_DIR SPEC_JSON [SPEC_JSON ...]');process.exit(2);}
if(!nativeBuiltPetAvailable()){console.error('Building a pet needs the asset tree (resources/petz) and the project Python (PETZ_TEST_PYTHON or .venv).');process.exit(1);}
const out=resolve(directory),made=[];mkdirSync(out,{recursive:true});
// The fixed stream: SHA-256 of a counter, handed out through the crypto object the UUID platform reads by default.
const real=globalThis.crypto;let drawn=0;
Object.defineProperty(globalThis,'crypto',{configurable:true,value:{get subtle(){return real.subtle;},randomUUID:()=>real.randomUUID(),
 getRandomValues(array){const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);for(let at=0;at<bytes.length;at+=32)bytes.set(createHash('sha256').update('build-test-pets '+drawn++).digest().subarray(0,Math.min(32,bytes.length-at)),at);return array;}}});
let housemate=null;
for(const text of specs){
 const pet=await buildNativePet(JSON.parse(text),housemate),file=join(out,pet.name+'.pet');
 writeFileSync(file,pet.bytes);
 made.push({name:pet.name,file,sha256:createHash('sha256').update(pet.bytes).digest('hex'),bytes:pet.bytes.length});
 housemate=pet;
}
console.log(JSON.stringify(made));
process.exit(0);
