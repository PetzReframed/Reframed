import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {CustomBreedError,readBreedModule,matchBreedProgram,inspectCustomBreedFile,buildBreedStartupPacket} from '../../web/petz/custom-breed-file.js';
import {NATIVE_BREED_CODE_EVIDENCE,NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';
import {makeHexedBreed,recolourBallz} from './custom-breed-fixture.mjs';
import {gameFilesAvailable} from './game-files.mjs';
import {stock,serverPackets} from './custom-breed-stock.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const refusal=(run,code)=>assert.throws(run,error=>error instanceof CustomBreedError&&error.code===code,code);

test('a file that carries a Petz 4 breed program is the child of the Petz 5 breed of its name',async context=>{
 const petz4=process.env.PETZ4_GAME_DIR;
 if(!gameFilesAvailable){context.skip('Provide the tracked Petz assets and PETZ_TEST_PYTHON.');return;}
 if(!petz4||!existsSync(`${petz4}/Resource/Catz/Persian.cat`)){context.skip('Set PETZ4_GAME_DIR to a Petz 4 installation');return;}
 const old=name=>new Uint8Array(readFileSync(`${petz4}/Resource/${name.endsWith('.cat')?'Catz':'Dogz'}/${name}`));
 assert.equal(NATIVE_PETZ4_BREED_CODE_EVIDENCE.length,22);
 for(const row of NATIVE_PETZ4_BREED_CODE_EVIDENCE){
  const bytes=old(row.name),found=matchBreedProgram(readBreedModule(bytes),bytes);
  assert.equal(hash(bytes),row.sha256,row.name);assert.equal(found.petz4,true);assert.equal(found.parent,NATIVE_BREED_CODE_EVIDENCE.find(r=>r.name===row.name));
  // No Petz 5 file is taken for a Petz 4 one.
  const current=stock(row.name);
  assert.equal(matchBreedProgram(readBreedModule(current),current).petz4,false);
 }
 // A hexed Petz 4 Persian under its shipped name and ID takes the Petz 5 Persian's place, with its own LNZ and palette name.
 const persian=old('Persian.cat'),hexed=makeHexedBreed(persian,{parentName:'Persian',lnz:{PR:text=>'[Palette]\r\nFestive\r\n\r\n'+recolourBallz(text,145)}}),info=inspectCustomBreedFile('Persian.cat',hexed);
 assert.deepEqual([info.parent,info.petz4,info.replaces,info.id,info.palette,info.breedName],['Persian.cat',true,'Persian.cat',1003,'Festive','Persian']);
 const renamed=inspectCustomBreedFile('Pershex.cat',makeHexedBreed(persian,{parentName:'Persian',name:'Pershex',id:21010}));
 assert.deepEqual([renamed.parent,renamed.petz4,renamed.replaces,renamed.id],['Persian.cat',true,null,21010]);
 for(const name of ['Bunny.cat','Pig.dog']){
  const description=inspectCustomBreedFile(name,old(name));
  assert.equal(description.replaces,name);
  assert.equal(description.petz4,true);
 }
 const broken=hexed.slice();broken[0x1400]^=1;refusal(()=>inspectCustomBreedFile('Persian.cat',broken),'code');
 const packets=serverPackets(),packet=buildBreedStartupPacket({fileName:'Persian.cat',bytes:hexed,stockPackets:packets}),shipped=packets.find(p=>p.modules[0].container==='Catz/Persian.cat');
 assert.equal(packet.modules[0].container,'Catz/Persian.cat');assert.notEqual(packet.modules[0].sha256,shipped.modules[0].sha256);
 assert.deepEqual(packet.modules.slice(1).map(m=>m.resources.map(r=>r.type+':'+r.name)),shipped.modules.slice(1).map(m=>m.resources.map(r=>r.type+':'+r.name)));
 // What the Petz 5 Persian's program names is all in the Petz 4 file; only the Petz 5 file's second picture is not.
 const keys=m=>new Set(m.resources.map(r=>r.type+':'+r.name));
 assert.deepEqual([...keys(shipped.modules[0])].filter(k=>!keys(packet.modules[0]).has(k)),['BMP:PERSA']);
});
