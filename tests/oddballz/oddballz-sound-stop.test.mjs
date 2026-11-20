//1070:3d8c soundStop ->1018 vtable2036+1c ->1f02: rand() writes the
//shared epoch even without a loaded table. No audio owner is substituted.
import test from 'node:test';
import assert from 'node:assert/strict';
import{createOddballzScriptSprite,stepOddballzScript,ODDBALLZ_OPCODES as OP}from '../../web/oddballz/script.js';
import{createOddballzRandom}from '../../web/oddballz/raster.js';
import{createOddballzSoundOwner,createOddballzSoundSharedState}from '../../web/oddballz/sound-queue.js';
function fixture(words){
 const random=createOddballzRandom(17),sprite=createOddballzScriptSprite(random),trace=[];
 sprite.library={actions:[{end:1}]};sprite.action=0;sprite.current=sprite.planned=1;sprite.any=0;sprite.trace=trace;
 const stack=sprite.levels[0];stack.words.set(words);stack.top=stack.most=words.length;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},
  alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){}};
 return{sprite,random,trace,body,oracle:createOddballzRandom(random.state),run:()=>stepOddballzScript(sprite,body)};
}

test('soundStop consumes its epoch draw before the next main-script random frame',()=>{
 const f=fixture([OP.soundStop,OP.rand,10,100]);f.oracle.next();const frame=f.oracle.next()%91+10;
 f.run();assert.equal(f.body.state[0],frame);assert.equal(f.random.state,f.oracle.state);
 assert.deepEqual(f.trace.filter(e=>e[0]==='sound'),[['sound','soundStop0']]);
});

test('each repeated soundStop consumes one draw even without an audio owner or loaded sound table',()=>{
 const f=fixture([OP.soundStop,OP.soundStop,10]);f.oracle.next();f.oracle.next();
 f.run();assert.equal(f.random.state,f.oracle.state);assert.equal(f.body.state[0],10);
 assert.deepEqual(f.trace.filter(e=>e[0]==='sound'),[['sound','soundStop0'],['sound','soundStop0']]);
});

test('a layer soundStop advances the same live stream before its random frame',()=>{
 const f=fixture([10]),layer=f.sprite.layers[0];layer.words.set([OP.soundStop,OP.rand,20,100]);layer.top=layer.most=4;f.sprite.layerFirst[0]=20;
 f.oracle.next();const frame=f.oracle.next()%81+20;
 f.run();assert.equal(f.body.state[0x46],frame);assert.equal(f.random.state,f.oracle.state);
 assert.deepEqual(f.trace.filter(e=>e[0]==='sound'),[['sound','soundStop0']]);
});

test('soundEmptyQueue changes no RNG state before a subsequent random frame',()=>{
 const f=fixture([OP.soundEmptyQueue,OP.rand,10,100]),frame=f.oracle.next()%91+10;
 f.run();assert.equal(f.body.state[0],frame);assert.equal(f.random.state,f.oracle.state);
 assert.deepEqual(f.trace.filter(e=>e[0]==='sound'),[['sound','soundEmptyQueue0']]);
});

function boundSound(words,layer=false){
 const f=fixture(layer?[10]:words),shared=createOddballzSoundSharedState(),stops=[],played=[];
 if(layer){
  const stack=f.sprite.layers[0];stack.words.set(words);stack.top=stack.most=words.length;f.sprite.layerFirst[0]=20;
 }
 const sound=createOddballzSoundOwner(shared,{random:f.random,readTicks:()=>10,
  stopBackend(){stops.push(shared.epoch);},onOverflow(){assert.fail('unexpected queue overflow');},
  play(bytes){
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   played.push([view.getInt16(0,true),view.getInt32(2,true),view.getInt32(6,true),view.getInt32(10,true),view.getInt16(14,true),bytes[16]]);
  }});
 sound.setup(new TextEncoder().encode('Sounds root path=sound\na.wav\nb.wav\n'), '');
 const shell={field214:0,width:640,height:480};
 f.sprite.soundActor={sound,middle:{x:480},soundRequest:{loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0}};
 f.sprite.soundShell=shell;
 return {...f,sound,shared,stops,played,shell};
}

for(const layer of [false,true]){
 const label=layer?'layer':'main';
 test('the bound '+label+' soundStop calls the original owner and changes the shared epoch without clearing its queue',()=>{
  const f=boundSound([OP.soundStop,20],layer);
  f.sound.secondaryId=1;f.sound.enqueue(new Uint8Array(0x110));assert.equal(f.sound.count,1);
  const epoch=f.oracle.next();
  f.run();
  assert.deepEqual(f.stops,[0]);assert.equal(f.shared.epoch,epoch);assert.equal(f.random.state,f.oracle.state);
  assert.equal(f.sound.count,1);assert.equal(f.sound.secondaryId,1);
  f.sound.drain();assert.equal(f.sound.secondaryId,-1);assert.equal(f.sound.count,0);
 });
 test('the bound '+label+' soundEmptyQueue drops waiting requests and preserves the active sound and shared epoch',()=>{
  const f=boundSound([OP.soundEmptyQueue,20],layer);
  f.sound.secondaryId=1;f.sound.enqueue(new Uint8Array(0x110));assert.equal(f.sound.count,1);
  f.run();assert.equal(f.sound.count,0);assert.equal(f.sound.secondaryId,1);
  assert.deepEqual(f.stops,[]);assert.deepEqual(f.played,[]);assert.equal(f.shared.epoch,0);
  assert.equal(f.random.state,f.oracle.state);
 });
}

const playOne=0x755d,queueOne=0x7562,queueThree=0x7564;
test('queued script sound retains negative-candidate overrides and copies defaults after each selected id',()=>{
 const f=boundSound([OP.soundLoop,4,OP.soundSetPan,-73,OP.soundSetPitch,112,OP.soundSetVolume,57,
  OP.soundSetDefltVocPitch,88,queueThree,-1,-4,-2,queueThree,-1,0,1,queueOne,1,20],true);
 const selected=f.oracle.next()%2;f.oracle.next();
 f.run();
 assert.deepEqual(f.played,[[4,-73,112,57,selected,0],[0,0,88,100,1,0]]);
 assert.equal(f.sound.requestDefaults.field40,88);assert.equal(f.random.state,f.oracle.state);
});

test('a direct script sound derives pan from the live actor while a queued sound uses the restored owner defaults',()=>{
 const f=boundSound([OP.soundSetDefltVocPitch,82,OP.soundSetPan,-65,OP.soundSetPitch,114,
  OP.soundSetVolume,75,OP.soundLoop,2,playOne,1,queueOne,0,20]);
 const admit=f.sound.admit,calls=[];
 f.sound.admit=(request,shell)=>{
  calls.push([{...request},shell]);return admit(request,shell);
 };
 f.oracle.next();f.oracle.next();f.oracle.next();
 f.run();
 assert.equal(calls.length,1);const [[request,shell]]=calls;assert.equal(shell,f.shell);
 assert.deepEqual([request.loop,request.pan,request.pitch,request.volume,request.id,request.filenameFlag],[2,50,114,75,1,0]);
 assert.deepEqual(f.played,[[0,0,82,100,0,0]]);
 assert.equal(f.random.state,f.oracle.state);
});
