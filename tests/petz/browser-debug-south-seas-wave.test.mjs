import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

test('South Seas Wave water overlay follows native projected bounds and crest and disappears when dry',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const renderer=alloc(16),front=alloc(0xa0),source={},area={field114:0},canvas={width:1920,height:1080};
 heap.writePointer(renderer,12,front);heap.writePointer(front,0x9c,source);
 const data=new DataView(front.buffer,front.byteOffset,front.byteLength);data.setInt32(12,576,true);data.setInt32(16,128,true);
 let wave={bounds:{field0:-448,field4:720,field8:1472,fieldc:1080},crest:[{x:-448,y:720},{x:512,y:800},{x:1472,y:900}]};
 const world={global668e30:renderer,global66a820:area,wideSouthSeasWaveGeometry:()=>wave};
 const client={appendChild(){},ownerDocument:{createElement:()=>({dataset:{},style:{},setAttribute(){},remove(){}})}},records=[];
 const api=createBrowserDebugGeometry(world,{client:()=>client,canvas:()=>canvas,overlay:r=>records.push(r)});
 const show=()=>api.display(canvas,{source,x:0,y:0,sourceX:128,sourceY:128});
 show();api.set(true);
 const geometry=()=>records.at(-1).geometry;
 assert.deepEqual(geometry().rects.find(r=>r.label==='Wave water'),{kind:'region',label:'Wave water',x:0,y:720,width:1920,height:360});
 assert.deepEqual(geometry().polygons,[{kind:'region',label:'',closed:false,points:[[0,720],[960,800],[1920,900]]}]);
 wave={bounds:{field0:-448,field4:950,field8:1472,fieldc:1080},crest:[{x:-448,y:950},{x:1472,y:1000}]};show();
 assert.equal(geometry().rects.find(r=>r.label==='Wave water').height,130);
 assert.deepEqual(geometry().polygons[0].points,[[0,950],[1920,1000]]);
 wave=null;show();assert.equal(geometry().rects.some(r=>r.label==='Wave water'),false);assert.deepEqual(geometry().polygons,[]);
});
