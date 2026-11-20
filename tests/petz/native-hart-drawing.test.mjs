import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHartConstruction,NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {createNativeHartMating} from '../../web/petz/native-hart-mating.js';
import {createNativeHartDrawing} from '../../web/petz/native-hart-drawing.js';
const ansi=s=>new TextEncoder().encode(s+'\0'),str=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// Sprite_Hart+74 4e8e20: real Hart construction and announcement, hooked GDI text,
// Alpo draw and filmstrip blit so every argument is observable.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeHartMatingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const actor=createNativeHartConstruction(world).construct(world.allocateNativePetConstruction(0x3f8c)),frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(8,20,true);d.setUint16(10,10,true);
 const film={fieldc:1,field112:-1,field114:{field90:0,field98:0,words:Array(8).fill(-1)},field148:{field88:2,field84:[{field10:ansi('HartA'),field14:0,field1c:1,field18:frame},{field10:ansi('ButtA'),field14:5,field1c:2,field18:frame}]}};
 actor.execution.field3c24=film;world.global66ac48=actor;world.global66a810={};world.addNativeMatingHartToCurrentArea=()=>{};
 createNativeHartMating(world).show(actor,{field0:100,field4:200},ansi('Ann'),ansi('Bob'),ansi('Kits'));
 const events=[],destination={surface:true};let textWidth=8;
 world.drawNativeHartAlpo4ac7e0=(...a)=>events.push(['alpo',...a.slice(1)]);
 world.measureNativeHartText4405d0=(owner,out,text,style,size)=>{assert.equal(owner,destination);events.push(['measure',str(text),style,size]);out.field0=0;out.field4=0;out.field8=textWidth;out.fieldc=12;return out;};
 world.drawNativeHartText440040=(owner,text,r,fg,bg,style,size,width)=>events.push(['text',str(text),[r.field0,r.field4,r.field8,r.fieldc],fg,bg,style,size,width]);
 world.drawNativeHartFilmstrip435540=(f,i,dst,r,c,k)=>events.push(['blit',i,[r.field0,r.field4,r.field8,r.fieldc],r===c,k]);
 return{heap,world,actor,film,events,destination,set width(v){textWidth=v;},api:createNativeHartDrawing(world)};
}
const view=f=>new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset);
test('text waits for the HartA stack to finish; the counter suppresses the button frame',()=>{
 const f=fixture();assert.equal(f.film.field114.field90,1);assert.equal(f.film.field114.field98,0);
 f.api.invoke(f.actor,NATIVE_HART_TABLES.root,0x74,'clip','bounds',f.destination,0);
 assert.deepEqual(f.events,[['alpo','clip','bounds',f.destination,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('finished stack prints both lines centred on +28, first raised 60, right edge from +28',()=>{
 const f=fixture();f.film.field114.field98=1;f.api.invoke(f.actor,NATIVE_HART_TABLES.root,0x74,'clip','bounds',f.destination,0);
 // +28 is [95,190,105,210]: centre (100,200). An 8x12 line centres to [96,194,104,206], then right=105.
 assert.deepEqual(f.events.slice(1),[
  ['measure','Ann and Bob',1,3],['text','Ann and Bob',[96,134,105,146],0xf5,-1,1,3,0],
  ['measure','Kits',1,3],['text','Kits',[96,194,105,206],0xf5,-1,1,3,0]]);
});
test('a line wider than +28 is remeasured and drawn at size 2',()=>{
 const f=fixture();f.film.field114.field98=1;f.width=20;f.api.invoke(f.actor,NATIVE_HART_TABLES.root,0x74,'c','b',f.destination,0);
 const sizes=f.events.filter(e=>e[0]==='measure').map(e=>e[3]),drawn=f.events.filter(e=>e[0]==='text').map(e=>e[6]);
 assert.deepEqual(sizes,[3,2,3,2]);assert.deepEqual(drawn,[2,2]);
});
test('a clear counter blits the named button frame plus the +3c74 WORD into +3c60',()=>{
 const f=fixture();view(f).setInt32(0x3c7c,0,true);view(f).setInt32(0x3c74,0x10002,true);
 f.api.invoke(f.actor,NATIVE_HART_TABLES.root,0x74,'c','b',f.destination,0);
 const blit=f.events.find(e=>e[0]==='blit'),r=[0x3c60,0x3c64,0x3c68,0x3c6c].map(o=>view(f).getInt32(o,true));
 assert.deepEqual(blit,['blit',7,r,true,0xfd]);
});
test('+70 draws through +74 with the live +28 bounds; other tables are not claimed',()=>{
 const f=fixture();f.api.invoke(f.actor,NATIVE_HART_TABLES.root,0x70,f.destination,3);
 assert.equal(f.events[0][0],'alpo');assert.equal(f.events[0][1],f.events[0][2]);assert.equal(f.events[0][3],f.destination);assert.equal(f.events[0][4],3);
 f.world.invokeUnknownNativeHartDrawingVirtual=(a,t,s)=>s;assert.equal(f.api.invoke(f.actor,{address:1},0x74),0x74);
});
