import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFootprint,NATIVE_FOOTPRINT_TABLES as tables,isNativeFootprintTable} from '../../web/petz/native-footprint.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {NATIVE_TEXTURE_BITMAP_VTABLE} from '../../web/petz/native-texture-bitmap.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeSpriteConstruction} from '../../web/petz/native-sprite-construction.js';

function constructWithRows(edit) {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const world = {...heap.hostServices, constructNativeSprite(actor, flag) {
    createNativeSpriteConstruction(actor, world).construct(flag);
    edit(actor, Object.values(actor.fudgers));
  }};
  const raw = world.allocateNativePetConstruction(0x3c6c);
  createNativeFootprint(world).construct(raw, 1);
  return raw;
}

test('repeated footprint construction preserves each movement record’s own padding', () => {
  for (const seed of [0, 51, 143, 0]) {
    const raw = constructWithRows((_, rows) => {
      for (const [i, row] of rows.entries()) row.backing.fill(seed + i);
    });
    for (let i = 0; i < 59; i++) {
      const start = 0x1e0 + i * 0xb8;
      for (const byte of [4, 0x34, 0x70, 0x7c]) assert.equal(raw[start + byte], 0);
      for (const pos of [5, 0x35, 0x71, 0x7d, 0x24, 0xac]) {
        const size = pos & 3 ? 3 : 4;
        assert.deepEqual(raw.slice(start + pos, start + pos + size), new Uint8Array(size).fill(seed + i));
      }
      assert.equal(new DataView(raw.buffer).getUint32(start + 0xb4, true), 0x3fc99999);
    }
  }
});

test('a late movement record override sees only the preceding constructor writes', () => {
  const events = [];
  for (const rowGetter of [true, false]) {
    assert.throws(() => constructWithRows((actor, rows) => {
      const stop = () => {
        events.push([rows[57].fieldb4, rows[58].fieldb0]);
        throw Error('interrupted record');
      };
      if (rowGetter) Object.defineProperty(actor.fudgers, '0x2b90', {get: stop});
      else Object.defineProperty(rows[58], 'fieldb4', {set: stop});
    }), /interrupted record/);
  }
  assert.deepEqual(events, [[0x3fc99999, 0], [0x3fc99999, 0x9999999a]]);
});

function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeFootprint(world),raw=world.allocateNativePetConstruction(0x3c6c),actor=api.construct(raw,1);return{heap,world,api,raw,actor,s:actor.execution};}
test('footprint owns original Alpo members and displaced head, with inert interaction flags',()=>{const f=fixture(),s=f.s;assert.equal(s.field0,tables.root);assert.equal(s.field3430.field0,tables.host);assert.equal(s.field364c.field0,tables.member);assert.equal(s.field3c60.field0,tables.head);assert.equal(s.field3c60.field4,s.field3c60);assert.equal(s.field3c60.field8,s.field3c60);assert.equal(s.field130.field4+0x130,0x3c60);assert.equal(s.field3434.field4+0x3434,0x3c60);assert.deepEqual([s.flag3665,s.flag3667,s.flag3668,s.flag3669,s.flag366a],[0,0,0,0,0]);assert.equal(f.raw[0x366b],0xa5);assert.equal(isNativeFootprintTable({...tables.root}),false);assert.equal(f.heap.bytes(s.field3ba0).length,128);});
function prepare(f){const events=[],film={},point={field0:30,field4:40},changed={address:99};Object.assign(f.world,{getNativeFootprintStackBytes:(a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId(id){f.s.field0=changed;return id+1;},invokeNativeFootprintVirtual(a,t,slot,...args){events.push(slot);if(slot===0x1f4){assert.equal(t,tables.root);assert.equal(args[0].field0,4001);assert.equal(args[0].field2[0],70);assert.equal(args[0].backing[0x306],0xa5);assert.equal(args[1],4);}else if(slot===0x2c){assert.equal(t,changed);assert.equal(args[0].field8,15);point.field0=39;point.field4=49;}else if(slot===0x38){assert.equal(t,changed);assert.deepEqual(args.slice(1),[39,49]);}},constructNativeFootprintFilmstrip(raw,library){events.push('construct');assert.equal(f.heap.bytes(raw).length,0x150);assert.equal(library,f.s.field4);assert.equal(f.s.field3b6c,-40000);assert.equal(f.s.flag3b78,1);return film;},loadNativeFootprintFilmstrip(filmArg,path){events.push('load');assert.equal(filmArg,film);assert.equal(f.s.field3c24,film);assert.equal(path,'\\Art\\Sprites\\Foot\\Foot_C1.spr');return false;},selectNativeFootprintFilmstrip(filmArg,name){events.push('select');assert.equal(name,'FootA');},getNativeFootprintRectangle(filmArg,out,name){events.push('rectangle');assert.equal(name,'FootA');out.field8=15;return out;},registerNativeFootprint(a){events.push('register');assert.equal(a,f.actor);}});return{events,point,film};}
test('initializer retains captured dispatch, actual automatic padding, publication and point reload order',()=>{const f=fixture(),p=prepare(f);f.api.initialize(f.actor,4000,p.point,Uint8Array.of(67,49,0));assert.deepEqual(p.events,[0x1f4,'construct','load','select','rectangle',0x2c,0x38,'register']);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native Filmstrip constructor failure frees unpublished allocation and automatic storage',()=>{const f=fixture(),p=prepare(f);let raw,freed;const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction;f.world.allocateNativePetConstruction=n=>(raw=allocate(n));f.world.freeNativePetConstruction=x=>{freed=x;free(x);};f.world.constructNativeFootprintFilmstrip=()=>{throw {nativeCode:9};};assert.throws(()=>f.api.initialize(f.actor,4000,p.point,'C1'),e=>e.nativeCode===9);assert.equal(freed,raw);assert.equal(f.s.field3c24,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('failure after Filmstrip publication retains owner for destruction',()=>{const f=fixture(),p=prepare(f);let frees=0;f.world.freeNativePetConstruction=()=>{frees++;};f.world.loadNativeFootprintFilmstrip=()=>{throw {nativeCode:8};};assert.throws(()=>f.api.initialize(f.actor,4000,p.point,'C1'),e=>e.nativeCode===8);assert.equal(f.s.field3c24,p.film);assert.equal(frees,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('completion check runs after inherited update and always refreshes, including equal stack cursors',()=>{for(const [end,position,done] of [[5,4,false],[5,5,true],[5,6,true]]){const f=fixture(),events=[],film={field114:{field90:-9,field98:0}};f.s.field3c24=film;f.world.runNativeFootprintAlpoUpdate=a=>{events.push('base');film.field114.field90=end;film.field114.field98=position;};f.world.invokeNativeFootprintVirtual=(a,t,slot,...args)=>{events.push(slot);assert.equal(t,tables.root);if(slot===0x6c)assert.deepEqual(args,[1]);};f.api.phase(f.actor,tables.host,8);assert.deepEqual(events,done?['base',0x6c,0x1f8]:['base',0x1f8]);}});
test('generic captured Footprint deletion releases actual Filmstrip and base owners, and clears external references',()=>{const f=fixture();Object.assign(f.world,{resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})});const film=createNativeFilmstripLoading(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);f.s.field3c24=film;const owned=[f.actor,film,f.s.field3c18,f.s.field3ba0,f.s.field364c.field4,f.s.field3430.field110,f.s.field3168,f.s.field329c,f.s.field160,f.s.field194],ref={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};ref.field4=ref;ref.field8=ref;createNativeReferenceLink(f.world).assign(ref,f.actor);assert.equal(ref.fieldc,f.actor);createNativeActorDeletion(f.world).invoke(f.actor,tables.root,0,1);assert.equal(ref.fieldc,null);assert.equal(ref.field4,ref);for(const p of owned)assert.throws(()=>f.heap.bytes(p),/freed/);});

test('Footprint captured deletion rejects address copies and flags0 retains only the actor allocation',()=>{const f=fixture();Object.assign(f.world,{global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})});const deletion=createNativeActorDeletion(f.world),owned=f.s.field3ba0;assert.throws(()=>deletion.invoke(f.actor,{...tables.root},0,0),/captured table/);assert.equal(f.s.field0,tables.root);deletion.invoke(f.actor,tables.root,0,0);assert.equal(f.heap.bytes(f.actor).length,0x3c6c);assert.throws(()=>f.heap.bytes(owned),/freed/);f.world.freeNativePetConstruction(f.actor);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('a footprint constructs its native filmstrip before loading and draws its live frame directly',()=>{
 const f=fixture(),p=prepare(f);delete f.world.constructNativeFootprintFilmstrip;f.s.field4=null;
 let loaded;
 f.world.loadNativeFootprintFilmstrip=(film,path)=>{
  assert.equal(path,'\\Art\\Sprites\\Foot\\Foot_C1.spr');assert.equal(f.s.field3c24,film);
  assert.equal(f.heap.bytes(film).length,0x150);assert.equal(film.field0,NATIVE_TEXTURE_BITMAP_VTABLE);loaded=film;
 };
 f.api.initialize(f.actor,4000,p.point,'C1');
 delete f.world.invokeNativeFootprintVirtual;loaded.fieldc=1;loaded.field112=3;
 const destination={},calls=[];f.world.drawNativeBitmap=(...args)=>calls.push(args);
 f.s.field0=tables.root;f.api.invoke(f.actor,tables.root,0x70,destination,0);
 const [film,frame,dest,bounds,clip,color]=calls[0];
 assert.equal(film,loaded);assert.equal(frame,3);assert.equal(dest,destination);assert.equal(bounds,clip);assert.equal(color,253);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
