import test from 'node:test';
import assert from 'node:assert/strict';
import {BROWSER_HEX_OPTIONS_KEY,createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {REFRAMED_HEX_DEFAULTS,resolveReframedHex} from '../../web/petz/reframed-hex.js';
import {TEST_PETS} from './test-pets.js';

function fixture(){
 const guid=new Uint8Array(16).fill(1),key=browserHexPetKey(guid),file=TEST_PETS.maleCat.name+'.pet';
 const rows=[{file,hexPetKey:key}],actor={execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:guid}}}};
 const data=new Map(),storage={getItem:key=>data.get(key),setItem:(key,text)=>data.set(key,text)};
 const load=()=>createBrowserHexSettings({storage,palettes:()=>[]}),hex=load();
 return {actor,rows,hex,load,record:()=>JSON.parse(data.get(BROWSER_HEX_OPTIONS_KEY)),
  apply:reframed=>hex.service.apply({...hex.options,reframed}),
  set:reframed=>hex.petApply(rows,file,{reframed},key)};
}

test('default drawing keeps the existing settings layout and inactive offsets stay available for editing',()=>{
 const {actor,hex,apply,load,record}=fixture();
 const initial=hex.service.snapshot().options;
 apply({...REFRAMED_HEX_DEFAULTS,opacity:{}});
 assert.deepEqual(record(),{version:2,options:initial,pets:{},items:{}});
 apply({eyeY:-200,headScale:25,opacity:{0:100}});
 assert.equal(hex.forPet(actor).reframed,undefined);
 assert.equal(load().service.snapshot().options.reframed.eyeY,-200);
 assert.equal(resolveReframedHex({tails:3,opacity:{0:25}},{tails:1,opacity:{0:100}}),undefined);
 hex.service.apply(initial);
 assert.equal(load().options.reframed,undefined);
});

test('shared drawing choices affect only pets, with stable resolved settings until edited',()=>{
 const {actor,hex,apply,set,load}=fixture();
 apply({eyePairs:4,heads:3,tailY:200,ballOpacity:50,opacity:{0:0,511:50}});
 const shared=hex.forPet(actor).reframed;
 assert.equal(hex.forPet(actor).reframed,shared);
 assert.equal(hex.forPet({execution:{field0:{address:0}}}).reframed,undefined);
 assert.equal(hex.forPet(null).reframed,undefined);
 set({heads:1,tails:2,addBallOpacity:0,opacity:{511:100}});
 const personal=hex.forPet(actor).reframed;
 assert.deepEqual(personal,{...REFRAMED_HEX_DEFAULTS,eyePairs:4,tails:2,tailY:200,ballOpacity:50,addBallOpacity:0,opacity:{0:0,511:100}});
 assert.equal(hex.forPet(actor).reframed,personal);
 assert.deepEqual(load().forPet(actor).reframed,personal);
 apply({headScale:200});
 assert.notEqual(hex.forPet(actor).reframed,personal);
 assert.equal(hex.forPet(actor).reframed.headScale,200);
 set({});
 assert.equal(hex.forPet(actor).reframed,undefined);
});

test('inputs and returned settings snapshots cannot mutate another drawing or the stored overrides',()=>{
 const {actor,hex,apply,set,load,rows}=fixture();
 const shared={heads:2,opacity:{1:10}},personal={tails:3,opacity:{2:25}};
 apply(shared);set(personal);
 const view=hex.petSnapshot(rows);
 view.options.reframed.heads=4;view.options.reframed.opacity[1]=90;
 view.pets[0].options.reframed.opacity[2]=60;
 shared.opacity[1]=0;personal.opacity[2]=0;
 assert.deepEqual(hex.petSnapshot(rows),load().petSnapshot(rows));
 assert.deepEqual(hex.forPet(actor).reframed.opacity,{1:10,2:25});
});

test('invalid counts, offsets, sizes and opacity maps leave both scopes unchanged',()=>{
 const {apply,set,record}=fixture();
 apply({tails:4});set({heads:2});
 const before=record();
 for(const invalid of [null,[],{other:1},{eyePairs:0},{heads:5},{tails:1.5},{headX:201},{eyeY:-201},
   {headScale:24},{tailScale:201},{ballOpacity:-1},{addBallOpacity:101},{opacity:[]},{opacity:null},
   {opacity:{'01':5}},{opacity:{'-1':0}},{opacity:{512:50}},{opacity:{1:'50'}},{opacity:{2:101}}]){
  assert.throws(()=>apply(invalid),TypeError);
  assert.throws(()=>set(invalid),TypeError);
 }
 assert.deepEqual(record(),before);
});
