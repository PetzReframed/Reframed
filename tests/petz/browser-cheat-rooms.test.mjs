import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatRooms} from '../../web/petz/browser-cheat-rooms.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},saved=new Map();let reads=0;
 const storage={getItem:k=>{reads++;return saved.get(k)??null;},setItem:(k,v)=>saved.set(k,v)};
 const room=key=>{const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4)),root={};registerNativeSceneAreaTables(key,{root,download:{},banner:{}});area.field0=root;heap.bytes(area,0x694,1)[0]=1;area.field690=world.allocateNativePetConstruction(36);return area;};
 const a=room('arabia'),b=room('wildWest');world.global66a810={field4:{fieldc:a}};return{heap,world,a,b,storage,saved,reads:()=>reads};}

test('room aggregate rejects stale targets and keeps persisted lighting independent across rooms',()=>{
 const f=fixture();f.world.getShlGlobals=()=>({field4f8:1});const api=createBrowserCheatRooms(f.world,{storage:f.storage});
 assert.equal(api.snapshot().id,'arabia');assert.equal(api.snapshot().weather.supported,false);
 api.apply({action:'set-room-time',roomId:'arabia',mode:'night'});assert.equal(f.world.nativeRoomTimeMode(f.a),3);
 f.world.global66a810.field4.fieldc=f.b;const before=[...f.saved];assert.throws(()=>api.apply({action:'set-room-time',roomId:'arabia',mode:'day'}),/room changed/);assert.deepEqual([...f.saved],before);
 assert.throws(()=>api.apply({action:'set-room-time',roomId:'arabia',mode:'day'}),error=>error.said.message.key==='cheats.refusal.roomChanged','the sentence of the catalog (browser-cheat-options.js)');
 api.apply({action:'set-room-time',roomId:'wildWest',mode:'day'});assert.equal(f.world.nativeRoomTimeMode(f.a),3);assert.equal(f.world.nativeRoomTimeMode(f.b),0);
 const restored=createBrowserCheatRooms(f.world,{storage:f.storage});assert.equal(restored.snapshot().time.mode,'day');f.world.global66a810.field4.fieldc=f.a;assert.equal(restored.snapshot().time.mode,'night');
 assert.throws(()=>api.apply({action:'unknown',roomId:'arabia'}),/Unknown/);
});
