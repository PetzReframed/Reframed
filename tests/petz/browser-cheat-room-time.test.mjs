import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatRoomTime,BROWSER_ROOM_TIME_KEY} from '../../web/petz/browser-cheat-room-time.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
import {browserCheatCurrentRoom} from '../../web/petz/browser-cheat-room-context.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},saved=new Map();let reads=0;
 const storage={getItem:k=>{reads++;return saved.get(k)??null;},setItem:(k,v)=>saved.set(k,v)};
 const room=key=>{const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4)),root={};registerNativeSceneAreaTables(key,{root,download:{},banner:{}});area.field0=root;heap.bytes(area,0x694,1)[0]=1;area.field690=world.allocateNativePetConstruction(36);return area;};
 const a=room('arabia'),b=room('wildWest');world.global66a810={field4:{fieldc:a}};return{heap,world,a,b,storage,saved,reads:()=>reads};}
test('lighting is cached per room, persists, defaults independently, and never writes the global clock mode',()=>{
 const f=fixture(),api=createBrowserCheatRoomTime(f.world,{storage:f.storage});f.world.getShlGlobals=()=>{throw Error('must not touch global mode');};
 assert.equal(api.snapshot().mode,'default');api.apply({mode:'night'});assert.equal(api.modeForArea(f.a),3);assert.equal(api.modeForArea(f.b),null);
 for(let i=0;i<100;i++)api.modeForArea(f.a);assert.equal(f.reads(),1);
 f.world.global66a810.field4.fieldc=f.b;api.apply({mode:'real-time'});assert.equal(api.modeForArea(f.a),3);assert.equal(api.modeForArea(f.b),2);
 const loaded=createBrowserCheatRoomTime(f.world,{storage:f.storage});assert.equal(loaded.modeForArea(f.a),3);assert.equal(loaded.modeForArea(f.b),2);
 loaded.apply({mode:'default'});assert.equal(loaded.modeForArea(f.b),null);assert.equal(loaded.modeForArea(f.a),3);
});
test('unsupported rooms and invalid modes reject; failed persistence retains prior choice',()=>{
 const f=fixture(),api=createBrowserCheatRoomTime(f.world,{storage:f.storage});api.apply({mode:'day'});
 assert.throws(()=>api.apply({mode:'dawn'}),/supported/);f.storage.setItem=()=>{throw Error('quota');};assert.throws(()=>api.apply({mode:'night'}),/quota/);assert.equal(api.modeForArea(f.a),0);
 f.heap.bytes(f.a,0x694,1)[0]=0;assert.equal(api.snapshot().supported,false);assert.throws(()=>api.apply({mode:'day'}),/does not support/);
});

test('restored widescreen lighting accepts an override without creating a native day/night owner',()=>{
 const f=fixture(),api=createBrowserCheatRoomTime(f.world,{storage:f.storage});
 f.heap.bytes(f.a,0x694,1)[0]=0;f.a.field690=null;
 f.world.restoredWideRoomTimeAvailable=area=>area===f.a;
 assert.equal(api.snapshot().supported,true);
 api.apply({mode:'night'});assert.equal(api.modeForArea(f.a),3);
 f.world.restoredWideRoomTimeAvailable=()=>false;
 assert.equal(api.snapshot().supported,false);
});
// What it says is a sentence of the catalog (browser-cheat-options.js), with the room's name as the game has it.
test('the lighting result, reason and refusal carry the record of their catalog sentence',()=>{
 const f=fixture(),api=createBrowserCheatRoomTime(f.world,{storage:f.storage}),room=browserCheatCurrentRoom(f.world).label;
 assert.deepEqual(api.apply({mode:'night'}),{message:`Lighting for ${room} updated.`,said:{message:{key:'cheats.result.lighting',values:{room}}}});
 f.heap.bytes(f.a,0x694,1)[0]=0;const {reason,said}=api.snapshot();
 assert.deepEqual([reason,said],['This room does not support day/night lighting.',{reason:{key:'cheats.refusal.noLighting',values:{}}}]);
 assert.throws(()=>api.apply({mode:'day'}),error=>error.said.message.key==='cheats.refusal.noLighting');
});
