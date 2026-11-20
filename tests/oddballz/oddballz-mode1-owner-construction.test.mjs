//1068:10d0: Ballz+4/materials,13d3 absent sound owner,13e5 zero history,
//then the150-entry table and real controller/reset owners. No food activation.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {loadOddballzScripts,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
const library=()=>({states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)});
function fixture(){
 const events=[],owner=createOddballzSprite(9),model=emptyOddballzLnzModel();
 model.textures[0]=0;model.textureList[0]={name:'tiny.bmp',flag:1};
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(29),view=new DataView(animation.buffer);view.setUint32(0,29,true);view.setUint16(4,11,true);
 view.setInt16(21,20,true);view.setInt16(23,-10,true);view.setInt16(25,5,true);
 const pixels=new Uint8Array(8192).fill(25),ballz=createOddballzBallz(header,model);
 let draws=0,reads=0,onRandom=null,onTexture=null;
 const random={next(){draws++;events.push('random');onRandom?.(draws);return draws;}};
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const soundContext={shared,readTicks(){assert.fail('construction must not read the sound clock');},
  play(){assert.fail('construction must not play sound');},onOverflow(){assert.fail('construction must not overflow sound');},
  stopBackend(){assert.fail('construction must not stop sound');}};
 const args={physicalOwner:owner,model,ballz,header,animations(n){assert.equal(n,0);reads++;return animation;},random,
  stage:{width:640,height:480},scene:{textures(n){events.push('material');assert.equal(n,0);onTexture?.();return pixels;}},soundContext};
 return{args,owner,model,ballz,pixels,random,shared,soundContext,events,draws:()=>draws,reads:()=>reads,
  onRandom(fn){onRandom=fn;},onTexture(fn){onTexture=fn;}};
}
const make=f=>creature.createOddballzMode1Owner(f.args);

test('mode1 owner realizes each material once before actual sound creation and150 table draws',()=>{
 const f=fixture();let field6a5c=91,material;
 Object.defineProperty(f.shared,'field6a5c',{configurable:true,get(){return field6a5c;},set(value){
  f.events.push('sound');assert.equal(f.draws(),0);assert.equal(f.ballz.materialsReady,true);
  material=f.ballz.materialTextures[0];assert.ok(material?.pixels===f.pixels);field6a5c=value;
 }});
 f.onTexture(()=>{assert.equal(f.draws(),0);assert.equal(f.owner.sound,undefined);assert.equal(field6a5c,91);});
 f.onRandom(n=>{if(n!==1)return;assert.equal(field6a5c,0);assert.equal(typeof f.owner.sound?.enqueue,'function');
  assert.equal(f.owner.sound.table,null);assert.ok(f.owner.state.every(v=>v===0));assert.ok(f.owner.drawn.every(v=>v===0));});
 const c=make(f);
 assert.ok(c===f.owner,'same actual physical owner');assert.deepEqual(f.events.slice(0,3),['material','sound','random']);
 assert.equal(f.events.filter(v=>v==='material').length,1);assert.equal(f.draws(),150);assert.equal(f.reads(),0);
 assert.ok(c.ballz.materialTextures[0]===material&&material.pixels===f.pixels,'no duplicate realization or decoded-pixel copy');
 assert.ok(c.sound.random===f.random);assert.equal(c.sound.table,null);assert.equal(c.sound.nameCount,0);
 assert.equal(c.sound.count,0);assert.equal(c.sound.epoch,0);assert.equal(c.bodyMode,1);
});

test('material input failure precedes sound-owner mutation and all script RNG',()=>{
 const f=fixture(),error=Error('decoded material failed');f.shared.field6a5c=73;
 f.onTexture(()=>{throw error;});
 assert.throws(()=>make(f),e=>e===error);
 assert.deepEqual(f.events,['material']);assert.equal(f.draws(),0);assert.equal(f.shared.field6a5c,73);
 assert.equal(f.owner.sound,undefined);assert.equal(f.ballz.materialTextures[0],null);
 //The existing retained-material path marks initialization at entry; a
 //decoded-input failure clears its slot without turning lazy loading back on.
 assert.equal(f.ballz.materialsReady,true);
});

test('sound adapter validation failure retains completed material prefix and consumes no script RNG',()=>{
 const f=fixture();f.shared.field6a5c=73;f.soundContext.play=null;
 assert.throws(()=>make(f),e=>e.name==='Error'&&/Sound queue requires play/.test(e.message));
 assert.deepEqual(f.events,['material']);assert.equal(f.draws(),0);assert.equal(f.reads(),0);
 assert.equal(f.ballz.materialsReady,true);assert.ok(f.ballz.materialTextures[0].pixels===f.pixels);
 assert.equal(f.owner.sound,undefined);assert.equal(f.shared.field6a5c,73);
});

test('injected RNG failure preserves the actual sound and material owners already constructed',()=>{
 const f=fixture(),error=Error('injected RNG failed');let sound,material;
 f.onRandom(n=>{if(n===1){sound=f.owner.sound;material=f.ballz.materialTextures[0];}if(n===3)throw error;});
 assert.throws(()=>make(f),e=>e===error);
 assert.equal(f.draws(),3);assert.equal(f.reads(),0);assert.deepEqual(f.events,['material','random','random','random']);
 assert.ok(f.owner.sound===sound&&typeof sound?.setup==='function');assert.ok(f.ballz.materialTextures[0]===material&&material.pixels===f.pixels);
 assert.equal(sound.table,null);assert.equal(sound.count,0);assert.equal(f.shared.field6a5c,0);
 assert.ok(f.owner.state.every(v=>v===0)&&f.owner.drawn.every(v=>v===0));
 //Native rand cannot throw. This pins completed adapter owners, not native
 //allocator unwinding or publication of the interrupted script-table owner.
});

test('native non-null sound guard retains a real existing owner without reading replacement context',()=>{
 const f=fixture(),sound=createOddballzSoundOwner(f.shared,{...f.soundContext,random:f.random});
 sound.setup(new TextEncoder().encode('Sounds root path=SOUNDS\none\n\n'),'ROOT');
 const table=sound.table;sound.epoch=12;sound.primaryId=7;f.shared.field6a5c=53;f.owner.sound=sound;
 Object.defineProperty(f.args,'soundContext',{get(){assert.fail('existing owner must bypass replacement sound context');}});
 const c=make(f);assert.ok(c.sound===sound&&sound.table===table);
 assert.deepEqual([sound.epoch,sound.primaryId,f.shared.field6a5c],[12,7,53]);assert.equal(f.draws(),150);
 assert.equal(f.events.filter(v=>v==='material').length,1);assert.equal(f.reads(),0);
});

test('constructed sound owner retains its platform for a later real admission mode gate',()=>{
 const f=fixture(),calls=[],platform={readMode(){assert.ok(this===platform);calls.push('mode');return 0;}};
 f.soundContext.platform=platform;f.soundContext.readTicks=()=>{calls.push('ticks');return 17;};
 f.soundContext.random={next(){assert.fail('sound context must not replace the actual constructor random source');}};
 const c=make(f),sound=c.sound;assert.deepEqual(calls,[]);assert.equal(f.draws(),150);assert.ok(sound.random===f.random);
 sound.setup(new TextEncoder().encode('Sounds root path=SOUNDS\none\n\n'),'ROOT');
 f.soundContext.platform={readMode(){assert.fail('retained owner must not read replacement context');}};
 const request=new Proxy({}, {get(){assert.fail('disabled mode must not read request fields or reach a backend');}});
 assert.equal(sound.admit(request,{field214:1,field216:0,field432:0}),4);
 assert.deepEqual(calls,['ticks','mode']);assert.ok(c.sound===sound);assert.equal(f.draws(),150);assert.equal(f.reads(),0);
});

test('completed native mode1 owns real2/2 stacks,76 reset banks and zero history until explicit library load',()=>{
 const f=fixture(),rect=f.owner.rect,middle=f.owner.middle,clamp=f.owner.clampRect,c=make(f),s=c.sprite;
 assert.ok(c.rect===rect&&c.middle===middle&&c.clampRect===clamp);
 assert.equal(s.levels.length,2);assert.equal(s.layers.length,2);assert.equal(s.fudgers.length,76);
 for(const stack of [...s.levels,...s.layers]){assert.equal(stack.words.length,5000);assert.equal(stack.top,0);assert.equal(stack.pos,0);}
 assert.deepEqual(Array.from(s.table),Array.from({length:150},(_,i)=>i+1));assert.equal(s.library,null);
 const expected=new Int16Array(creature.ODDBALLZ_STATE_WORDS);expected[0x2f]=1;
 assert.deepEqual(c.state,expected);assert.ok(c.drawn.every(v=>v===0));assert.equal(c.pose,null);
 assert.deepEqual(Array.from(s.layerFirst),[-1,-1]);assert.equal(s.acuteness,4);assert.equal(s.throwDeceleration,6);
 const body=c.body,sound=c.sound,material=c.ballz.materialTextures[0];
 loadOddballzScripts(s,library(),body);s.fudgers[17].setNow(5);s.fudgers[18].setNow(6);
 const result=stepOddballzScript(s,body);
 assert.equal(result&1,1);assert.equal(f.draws(),151);assert.equal(f.reads(),1);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[135,106]);assert.deepEqual(c.drawn,c.state);
 assert.ok(c.body===body&&c.sound===sound&&c.ballz.materialTextures[0]===material);
 assert.equal(f.events.filter(v=>v==='material').length,1,'library/body update does not recreate textures');
});

test('actual mode1 owner requires physical storage before material callbacks, sound or RNG',()=>{
 const f=fixture();delete f.args.physicalOwner;
 assert.throws(()=>make(f),e=>e.name==='Error'&&/physical|owner/i.test(e.message));
 assert.equal(f.draws(),0);assert.equal(f.reads(),0);assert.deepEqual(f.events,[]);assert.equal(f.ballz.materialsReady,false);
});

test('existing isolated mode1 and loaded mode2 APIs retain their construction behavior',()=>{
 const f=fixture();delete f.args.soundContext;
 f.onTexture(()=>assert.equal(f.draws(),150,'legacy isolated helper still supplies its script first'));
 const isolated=creature.createUnloadedOddballzMode1Body(f.args);
 assert.equal(isolated.sound,undefined);assert.equal(isolated.sprite.levels.length,2);assert.equal(f.draws(),150);
 const g=fixture();g.onTexture(()=>assert.equal(g.draws(),150,'mode2 ordering remains unchanged'));
 const loaded=creature.createOddballzCreature({...g.args,library:library(),frame:0});
 assert.equal(loaded.bodyMode,2);assert.equal(loaded.sprite.levels.length,6);assert.equal(loaded.sprite.layers.length,5);
 assert.equal(loaded.sound,undefined);assert.equal(g.draws(),151);assert.equal(g.reads(),1);
});
