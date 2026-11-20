//1130:030e named setup,1150:632f ShelfLimbo and76f3 GrubJar.
//Actual shared physical/sound owners and tiny verified-resource-shaped input;
//no default-table substitution, fabricated body, world update or playback.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
const api=()=>import('../../web/oddballz/physical-owner.js');
const bytes=text=>new TextEncoder().encode(text),zero=()=>({left:0,top:0,right:0,bottom:0});
function fixture(){
 const events=[],shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const shelf=createOddballzSprite(1),limbo=createOddballzSprite(4),owners=new Map([[1,shelf],[4,limbo]]);
 const random={next(){assert.fail('named owner setup/put-away must not consume random');}};
 const soundContext={shared,readTicks(){assert.fail('no sound clock');},play(){assert.fail('no playback');},onOverflow(){assert.fail('no overflow');},stopBackend(){assert.fail('no stop');},platform:{readMode(){assert.fail('no admission');}}};
 const context={random,shelf,stageRoot:'C:\\ODD',soundContext,resolveSprite(type){events.push(type);return owners.get(type)??null;}};
 const resources={defaultSounds:bytes('Sounds root path=Sounds\none\ntwo\n\n')};
 const owner=createOddballzSprite(99);Object.assign(owner.rect,{left:11,top:12,right:21,bottom:22});
 owner.previousRect={left:1,top:2,right:3,bottom:4};Object.assign(owner.middle,{x:16,y:17});
 owner.fielda3=5;owner.fieldb5=6;owner.fieldb7=7;owner.fieldb9=8;owner.fieldbb=9;owner.shown=0;owner.z=91;
 return{events,shared,shelf,limbo,owners,random,soundContext,context,resources,owner};
}

test('named physical setup owns real sound and zeroes native rectangles without publishing the stored middle',async()=>{
 const m=await api(),f=fixture(),o=f.owner,rect=o.rect,previous=o.previousRect,middle=o.middle;
 const marker={};f.shared.channels[1]=marker;f.shared.epoch=77;f.shared.field6a5c=19;
 for(const [i,row]of f.shared.cache.entries()){row.id=i;row.field0=100+i;}
 m.initializeOddballzNamedPhysicalOwner(o,0x10f,'GrubJar',f.resources,f.context);
 assert.equal(o.name,'GrubJar');assert.equal(o.type,15);assert.ok(o.rect===rect&&o.previousRect===previous&&o.middle===middle);
 assert.deepEqual(rect,zero());assert.deepEqual(previous,zero());assert.deepEqual(middle,{x:16,y:17});assert.equal(o.z,91);
 assert.deepEqual([o.fielda3,o.shown,o.fieldb5,o.fieldb7,o.fieldb9,o.fieldbb],[0,1,0,0,0,0]);
 assert.deepEqual(o.sound.table,{root:'C:\\ODD\\Sounds\\',names:['one','two']});assert.equal(o.sound.nameCount,2);
 assert.ok(o.sound.random===f.random);assert.equal(o.sound.count,0);assert.equal(o.sound.epoch,0);
 assert.equal(f.shared.epoch,77);assert.equal(f.shared.field6a5c,0);assert.ok(f.shared.channels[1]===marker);
 f.shared.cache.forEach((row,i)=>assert.deepEqual([row.id,row.field0],[-1,100+i]));assert.deepEqual(f.events,[]);
});

test('a non-null existing sound owner bypasses all replacement resource/context reads and table retirement',async()=>{
 const m=await api(),f=fixture(),o=f.owner,sound=createOddballzSoundOwner(f.shared,{...f.soundContext,random:f.random});
 sound.setup(f.resources.defaultSounds,'OLD');const table=sound.table;o.sound=sound;sound.count=3;sound.epoch=8;f.shared.cache[0].id=44;f.shared.field6a5c=9;
 const unused=new Proxy({}, {get(){assert.fail('existing sound must bypass replacement inputs');}});
 m.initializeOddballzNamedPhysicalOwner(o,3,'ShelfLimbo',unused,unused);
 assert.ok(o.sound===sound&&sound.table===table);assert.deepEqual([sound.count,sound.epoch,f.shared.cache[0].id,f.shared.field6a5c],[3,8,44,9]);
 assert.equal(o.name,'ShelfLimbo');assert.equal(o.type,3);assert.deepEqual(o.rect,zero());assert.equal(o.shown,1);
});

test('absent sound is assigned before default resource read and malformed bytes keep the native parser prefix',async()=>{
 const m=await api(),f=fixture(),o=f.owner,error=Error('default bytes unavailable');
 Object.defineProperty(f.resources,'defaultSounds',{get(){
  assert.equal(o.name,'GrubJar');assert.equal(o.type,15);assert.deepEqual(o.rect,zero());
  assert.equal(typeof o.sound?.setup,'function');assert.equal(o.sound.table,null);assert.equal(f.shared.field6a5c,0);throw error;
 }});
 assert.throws(()=>m.initializeOddballzNamedPhysicalOwner(o,15,'GrubJar',f.resources,f.context),e=>e===error);
 assert.equal(o.sound.table,null);assert.equal(o.shown,1);assert.deepEqual(f.events,[]);
 const g=fixture();g.resources.defaultSounds=bytes('wrong header\n');g.shared.cache[0].id=44;
 assert.throws(()=>m.initializeOddballzNamedPhysicalOwner(g.owner,3,'ShelfLimbo',g.resources,g.context),/Invalid sound table header/);
 assert.equal(g.owner.sound.table,null);assert.equal(g.owner.sound.nameCount,0);assert.equal(g.shared.cache[0].id,-1);
});

test('older bundle absence is an explicit named-setup failure after assigning the actual new sound owner',async()=>{
 const m=await api(),f=fixture();delete f.resources.defaultSounds;
 assert.throws(()=>m.initializeOddballzNamedPhysicalOwner(f.owner,3,'ShelfLimbo',f.resources,f.context),error=>error.name==='Error'&&/resource bytes/.test(error.message));
 assert.equal(typeof f.owner.sound?.setup,'function');assert.equal(f.owner.sound.table,null);assert.equal(f.owner.name,'ShelfLimbo');
});

test('named initializer retains exact previous-then-current rectangle store prefix on adapter failure',async()=>{
 const m=await api(),f=fixture(),o=f.owner,error=Error('top store failed'),previous=o.previousRect;
 Object.defineProperty(o.rect,'top',{get(){return 12;},set(){throw error;},configurable:true});
 assert.throws(()=>m.initializeOddballzNamedPhysicalOwner(o,3,'ShelfLimbo',f.resources,f.context),e=>e===error);
 assert.equal(o.name,'ShelfLimbo');assert.ok(o.previousRect===previous);assert.deepEqual(previous,zero());
 assert.deepEqual(o.rect,{left:0,top:12,right:21,bottom:22});assert.equal(o.type,99);assert.equal(o.shown,0);assert.equal(o.sound,undefined);
});

test('ShelfLimbo and GrubJar are distinct real physical/sound owners with their exact native initial holders',async()=>{
 const m=await api(),f=fixture(),limbo=m.createOddballzShelfLimbo(f.resources,f.context),jar=m.createOddballzGrubJar(f.resources,f.context);
 assert.deepEqual([limbo.type,limbo.name,jar.type,jar.name],[3,'ShelfLimbo',15,'GrubJar']);
 assert.ok(limbo.holder===f.limbo&&jar.holder===f.shelf);assert.ok(limbo.sound!==jar.sound&&limbo.sound.table!==jar.sound.table);
 for(const o of [limbo,jar]){
  assert.equal(o.z,-11000);assert.equal(o.shown,0);assert.equal(o.field7e67,1);assert.equal(o.takeable,1);
  assert.deepEqual([o.fieldb3,o.fieldb1],[1,1]);assert.deepEqual(o.rect,zero());assert.deepEqual(o.middle,{x:0,y:0});
  assert.equal(o.speed,0);assert.equal(o.friction,.85);assert.equal(o.spread,1);assert.equal(o.player,null);
  assert.equal(o.body,undefined,'no invented mode1 body for an unanimated physical owner');
 }
 assert.deepEqual(f.events,[4,1,1,1]);assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1],[1,1]);
});

test('holder setter preserves native null-Shelf guards and repeated lookup before actual dirty publication',async()=>{
 const m=await api(),f=fixture(),o=f.owner,next=createOddballzSprite(3);
 f.owners.delete(1);m.setOddballzPhysicalHolder(o,null,f.context);assert.equal(o.holder,null);
 m.setOddballzPhysicalHolder(o,next,f.context);assert.ok(o.holder===next);assert.deepEqual(f.events,[1,1]);
 assert.equal(f.shelf.fieldb1,undefined,'null Shelf does not become an implicit dirty receiver');
 f.owners.set(1,f.shelf);o.holder=f.shelf;f.events.length=0;
 let b3=0,b1=0;Object.defineProperty(f.shelf,'fieldb3',{get:()=>b3,set(v){assert.ok(o.holder===f.shelf);assert.equal(b1,0);b3=v;}});
 Object.defineProperty(f.shelf,'fieldb1',{get:()=>b1,set(v){assert.ok(o.holder===f.shelf);assert.equal(b3,1);b1=v;}});
 m.setOddballzPhysicalHolder(o,next,f.context);assert.ok(o.holder===next);assert.deepEqual(f.events,[1,1]);assert.deepEqual([b3,b1],[1,1]);
});

test('Shelf put-away uses the global Shelf before the separate stage lookup, in both directions',async()=>{
 const m=await api(),f=fixture(),o=f.owner,globalShelf=f.shelf,stageShelf=createOddballzSprite(1);f.owners.set(1,stageShelf);
 m.putOddballzPhysicalInShelf(o,1,f.context);
 assert.ok(o.holder===globalShelf);assert.equal(o.z,-11000);assert.equal(o.shown,0);assert.deepEqual([globalShelf.fieldb3,globalShelf.fieldb1],[1,1]);
 assert.equal(stageShelf.fieldb1,undefined);assert.deepEqual(f.events,[1]);
 globalShelf.fieldb3=globalShelf.fieldb1=0;f.events.length=0;m.putOddballzPhysicalInShelf(o,0,f.context);
 assert.equal(o.holder,null);assert.equal(o.z,0);assert.equal(o.shown,1);assert.deepEqual([globalShelf.fieldb3,globalShelf.fieldb1],[1,1]);assert.deepEqual(f.events,[1]);
});

test('Limbo return avoids type4 lookup and dirties an old Shelf through actual holder dispatch',async()=>{
 const m=await api(),f=fixture(),o=f.owner;o.holder=f.shelf;o.z=-11000;o.shown=0;
 m.putOddballzPhysicalInLimbo(o,0,f.context);
 assert.deepEqual(f.events,[1,1]);assert.equal(o.holder,null);assert.equal(o.z,0);assert.equal(o.shown,1);assert.equal(o.field7e67,1);
 assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1,o.fieldb3,o.fieldb1],[1,1,1,1]);
});

test('Shelf away rereads the global pointer after dirty dispatch rather than retaining the first receiver',async()=>{
 const m=await api(),f=fixture(),o=f.owner,first=f.shelf,replacement=createOddballzSprite(1);let flag=0;
 Object.defineProperty(first,'fieldb1',{get:()=>flag,set(value){assert.equal(first.fieldb3,1);flag=value;f.context.shelf=replacement;}});
 m.putOddballzPhysicalInShelf(o,1,f.context);
 assert.deepEqual([first.fieldb3,flag],[1,1]);assert.ok(o.holder===replacement);assert.equal(replacement.fieldb1,undefined);
 assert.deepEqual(f.events,[1],'stage lookup still resolves the first Shelf, independently of the changed global');
 assert.equal(o.z,-11000);assert.equal(o.shown,0);
});

test('put-away failures preserve exact flag, global dirty, z and holder prefixes',async()=>{
 const m=await api(),f=fixture(),o=f.owner,error=Error('Shelf lookup failed');
 o.shown=1;
 f.context.resolveSprite=()=>{throw error;};
 assert.throws(()=>m.putOddballzPhysicalInShelf(o,1,f.context),e=>e===error);
 assert.equal(o.field7e67,1);assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1],[1,1]);assert.equal(o.z,-11000);assert.equal(o.holder,null);assert.equal(o.shown,1);
 const g=fixture();Object.defineProperty(g.context,'shelf',{get(){throw error;}});
 assert.throws(()=>m.putOddballzPhysicalInShelf(g.owner,1,g.context),e=>e===error);
 assert.equal(g.owner.field7e67,1);assert.equal(g.owner.z,91);assert.equal(g.owner.holder,null);
 const h=fixture();h.context.resolveSprite=type=>{assert.equal(type,4);throw error;};
 assert.throws(()=>m.putOddballzPhysicalInLimbo(h.owner,1,h.context),e=>e===error);
 assert.equal(h.owner.field7e67,1);assert.equal(h.owner.z,-11000);assert.equal(h.owner.holder,null);
});

test('shown flag and dirty word ordering survives an interrupted dirty store',async()=>{
 const m=await api(),f=fixture(),o=f.owner,error=Error('dirty store failed');
 Object.defineProperty(o,'fieldb1',{set(){assert.equal(o.fieldb3,1);throw error;},configurable:true});
 assert.throws(()=>m.showOddballzPhysicalOwner(o),e=>e===error);assert.equal(o.shown,1);assert.equal(o.fieldb3,1);
 assert.throws(()=>m.hideOddballzPhysicalOwner(o),e=>e===error);assert.equal(o.shown,0);assert.equal(o.fieldb3,1);
});

//1150:789c/7952: actual named sound + Shelf-away precede1080:07f6's af WORD.
test('LightSwitch construction owns native fields, actual sound and Shelf holder without a fabricated input handler',async()=>{
 const m=await api(),f=fixture(),a=m.createOddballzLightSwitch(f.resources,f.context),b=m.createOddballzLightSwitch(f.resources,f.context);
 assert.deepEqual([a.type,a.name,a.field7f73,a.field7f75,a.fieldaf],[26,'LightSwitch',1,0,1]);
 assert.ok(a.holder===f.shelf&&b.holder===f.shelf);assert.ok(a!==b&&a.sound!==b.sound&&a.sound.table!==b.sound.table);
 assert.ok(a.rect!==b.rect&&a.middle!==b.middle&&a.clampRect!==b.clampRect);
 assert.deepEqual([a.z,a.shown,a.field7e67,a.fieldb3,a.fieldb1],[-11000,0,1,1,1]);
 assert.deepEqual(a.rect,zero());assert.deepEqual(a.middle,{x:0,y:0});assert.equal(a.takeable,1);assert.equal(a.player,null);
 assert.equal(a.body,undefined);assert.equal(a.update,undefined);assert.equal(a.point,undefined);
 assert.deepEqual(a.sound.table,{root:'C:\\ODD\\Sounds\\',names:['one','two']});assert.ok(a.sound.random===f.random);
 assert.deepEqual(f.events,[1,1,1,1]);
});

//Test-only source observation immediately after the actual factory allocation.
//All imported physical/sound dependencies remain real. No global prototypes or
//production APIs are changed, and failed local owners stay within this fixture.
let switchObservation=0;
async function observedSwitch(){
 const url=new URL('../../web/oddballz/physical-owner.js',import.meta.url),marker='const owner=createOddballzSprite(26);';
 let source=await readFile(url,'utf8');assert.equal(source.split(marker).length,2,'one actual LightSwitch allocation');
 source=source.replace(marker,marker+'__testOwner=owner;__testObserve(owner);');
 source=source.replace(/from '([^']+)'/g,(_,path)=>`from ${JSON.stringify(new URL(path,url).href)}`);
 source+='\nexport let __testOwner;let __testObserve=()=>{};export function __setTestObserve(value){__testObserve=value;}';
 return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#switch-${++switchObservation}`);
}
test('LightSwitch raw fields precede named sound setup and resource failure prevents put-away and final af store',async()=>{
 const m=await observedSwitch(),f=fixture(),error=Error('default sound unavailable');
  Object.defineProperty(f.resources,'defaultSounds',{get(){
   const o=m.__testOwner;assert.ok(o);assert.deepEqual([o.field7f73,o.field7f75,o.name,o.type],[1,0,'LightSwitch',26]);
   assert.equal(typeof o.sound?.setup,'function');assert.equal(o.sound.table,null);assert.equal(o.fieldaf,undefined);throw error;
  }});
  assert.throws(()=>m.createOddballzLightSwitch(f.resources,f.context),e=>e===error);
  const o=m.__testOwner;assert.equal(o.z,0);assert.equal(o.shown,1);assert.equal(o.holder,null);assert.equal(o.field7e67,0);
  assert.equal(o.fieldaf,undefined);assert.deepEqual(f.events,[]);
});
test('LightSwitch failed Shelf lookup preserves actual sound and put-away prefix without final af store',async()=>{
 const m=await observedSwitch(),f=fixture(),error=Error('Shelf lookup failed');
  f.context.resolveSprite=type=>{assert.equal(type,1);const o=m.__testOwner;assert.ok(o);
   assert.deepEqual([o.field7f73,o.field7f75,o.field7e67,o.z,o.shown],[1,0,1,-11000,1]);
   assert.equal(o.fieldaf,undefined);throw error;
  };
  assert.throws(()=>m.createOddballzLightSwitch(f.resources,f.context),e=>e===error);
  const o=m.__testOwner;assert.equal(o.sound.nameCount,2);assert.equal(o.holder,null);assert.equal(o.shown,1);assert.equal(o.fieldaf,undefined);
  assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1],[1,1]);
});
test('LightSwitch final af write occurs after hide and dirty stores and adds no further side effects',async()=>{
 const m=await observedSwitch(),f=fixture();let writes=0;
 m.__setTestObserve(owner=>Object.defineProperty(owner,'fieldaf',{configurable:true,set(value){
  assert.equal(this.type,26);assert.equal(value,1);assert.ok(this.holder===f.shelf);
  assert.deepEqual([this.shown,this.fieldb3,this.fieldb1],[0,1,1]);assert.deepEqual(f.events,[1,1]);writes++;
  Object.defineProperty(this,'fieldaf',{value,writable:true,enumerable:true,configurable:true});
  f.context.resolveSprite=()=>assert.fail('no lookup after final af store');
 }}));
 const o=m.createOddballzLightSwitch(f.resources,f.context);assert.equal(o.fieldaf,1);assert.equal(writes,1);
});
