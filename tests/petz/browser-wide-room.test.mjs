import assert from 'node:assert/strict';
import test from 'node:test';
import {fillWideRoomPixels} from '../../web/petz/native-wide-room.js';
import {createBrowserWideRoom,wideRoomPlacement} from '../../web/petz/browser-wide-room.js';

const roomWorkspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});

test('desktop displays native pixels, clipping the added sides equally and the extra floor first',()=>{
 assert.deepEqual(wideRoomPlacement(1920,1102,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(2560,1440,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(1280,900,22),{scale:1,cropLeft:320,width:1280,height:900});
 assert.deepEqual(wideRoomPlacement(1024,790,22),{scale:1,cropLeft:448,width:1024,height:790});
});

test('short desktop fits the classic area, while a phone fits the entire expanded room',()=>{
 const small=wideRoomPlacement(1280,598,22);
 assert.deepEqual(small,{scale:.75,cropLeft:106,width:1280,height:598});
 const phone=wideRoomPlacement(480,600,22,true);
 assert.deepEqual(phone,{scale:.25,cropLeft:0,width:480,height:292});
});

test('leaving the room during decode prevents an obsolete backdrop from appearing',async()=>{
 let fetched=[],finish;
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:true,blob:async()=>({})};}},
  createElement(){assert.fail('stale picture reached the document');}};
 const setting={enabled:true,subscribe(){}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting,refresh(){},decode:()=>new Promise(resolve=>{finish=resolve;})});
 owner.frame({key:'arabia'});await new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'custom'});finish({width:1920,height:1080});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-arabia.jxl']);
 assert.equal(owner.active(),false);
});

test('a failed optional variant leaves the native layout in place',async()=>{
 let fetched=0;
 const doc={defaultView:{fetch:async()=>{fetched++;return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){}});
 owner.frame({key:'familyroomr'});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(owner.active(),false);
 owner.frame({key:'familyroomr',x:100});assert.equal(fetched,2);
});

test('switching editions requests its own backdrop and restores classic dimensions if it is absent',async()=>{
 const fetched=[],workspace={style:{setProperty(){},removeProperty(){}},dataset:{}};
 const view={fetch:async url=>{fetched.push(url);return {ok:!url.includes('p4-circus'),blob:async()=>({})};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(_key,pixels)=>Boolean(pixels)});
 for(const [key,active] of [['circus',true],['p4-circus',false],['p4-toycloset',true]]){
  owner.frame({key});await new Promise(resolve=>setImmediate(resolve));assert.equal(owner.active(),active);
 }
 assert.deepEqual(fetched,['/content/images/wide-circus.jxl','/content/images/wide-p4-circus.jxl','/content/images/wide-p4-toycloset.jxl']);
});

test('startup reserves the wide view before initialization and reveals only the presented revision',async()=>{
 const workspace={...roomWorkspace(),querySelector:()=>null,getBoundingClientRect:()=>({left:0,top:0})},fetches=[],installs=[];
 const view={fetch:async url=>{fetches.push(url);return {ok:true,blob:async()=>({})};}};
 const viewport={style:{}},owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view},style:{}},viewport,workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async(_blob,url)=>url.endsWith('fridge-door.jxl')?{width:261,height:366,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(key,pixels,revision)=>{installs.push([key,revision]);return Boolean(pixels);}});
 owner.frame({key:'kitchen',revision:1},false);
 assert.deepEqual(fetches,[]);assert.equal(owner.active(),true);assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.arrange({width:1600,height:960,phone:false,style:(el,values)=>Object.assign(el.style,values)});
 assert.equal(viewport.style.width,'1600px');assert.equal(viewport.style.height,'960px');
 owner.frame({key:'kitchen',revision:1});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(installs,[['kitchen',1]]);assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.frame({key:null,revision:2,transition:true});
 owner.frame({key:'kitchen',revision:3});
 owner.frame({key:'kitchen',revision:1,presented:true});
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(installs,[['kitchen',1],['kitchen',3]]);
 owner.frame({key:'kitchen',revision:3,presented:true});assert.equal(workspace.dataset.wideRoomLoading,undefined);
 assert.equal(workspace.dataset.wideRoomPresentedKey,'kitchen');
 assert.equal(workspace.dataset.wideRoomPresentedRevision,'3');
 owner.frame({key:null,revision:4,transition:true});assert.equal(owner.active(),true);
 assert.equal(workspace.dataset.wideRoomPresentedKey,undefined);
 assert.equal(workspace.dataset.wideRoomPresentedRevision,undefined);
 owner.frame({key:null,revision:5});assert.equal(owner.active(),false);
});

test('room travel and superseded weather installs keep the last wide frame visible',async()=>{
 const workspace=roomWorkspace(),bounds=[],pending=new Map();
 const view={fetch:async()=>({ok:true,blob:async()=>({})}),__REFRAMED_DESKTOP_PETZ__:true,
  __REFRAMED_PETZ_ROOM_RESIZE__:true,location:{assign:url=>bounds.push(url)}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(_key,pixels,revision)=>
   pixels?new Promise(resolve=>pending.set(revision,resolve)):false});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'backyard',revision:1});await settle();pending.get(1)(true);
 owner.frame({key:'backyard',revision:1,presented:true});await settle();
 owner.frame({key:null,revision:2,transition:true});
 owner.frame({key:'salon',revision:3});await settle();
 owner.frame({key:'salonn',revision:4});await settle();
 owner.frame({key:'salon',revision:5});await settle();
 pending.get(3)(false);pending.get(4)(false);await settle();
 assert.equal(workspace.dataset.wideRoomLoading,undefined);assert.equal(owner.active(),true);
 pending.get(5)(true);owner.frame({key:'salon',revision:5,presented:true});await settle();
 assert.deepEqual(bounds,['/__desktop/room-layout/wide']);
});

test('native DIB preserves every original byte and fills the adjacent wings and floor',()=>{
 const stride=1920*3,sourceStride=1024*3,center=new Uint8Array(sourceStride*768),art=new Uint8Array(1920*1080*4);
 for(let i=0;i<center.length;i++)center[i]=(i*23+(i>>>9))&255;
 art.fill(173);
 art.set([1,2,3,255]);art.set([4,5,6,255],art.length-4);
 const wide=new Uint8Array(stride*1080);fillWideRoomPixels(wide,stride,center,sourceStride,art);
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(wide.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
 }
 const color=(x,y)=>[...wide.subarray((1079-y)*stride+x*3,(1079-y)*stride+x*3+3)];
 assert.deepEqual(color(0,0),[3,2,1]);assert.deepEqual(color(1919,1079),[6,5,4]);
 for(const [x,y] of [[447,767],[1472,0],[448,768],[1471,1079]])assert.deepEqual(color(x,y),[173,173,173]);
});

test('Kitchen appliance paint can cross the native edge while transparent pixels retain the installed room',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4);
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 paint(447,188,[72,39,11,255]);paint(448,188,[0,0,0,255]);paint(1468,182,[51,22,85,255]);
 for(const key of ['kitchen','kitchenn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(447,188),[11,39,72]);assert.deepEqual(pixel(448,188),[0,0,0]);
  assert.deepEqual(pixel(449,188),[71,71,71]);assert.deepEqual(pixel(1468,182),[85,22,51]);
 }
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-kitchen');
 assert.deepEqual(pixel(1468,182),[71,71,71]);
 paint(448,0,[0,0,0,255]); // An older RGB-only Kitchen has an opaque, blank center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'kitchen');
 assert.deepEqual(pixel(448,188),[71,71,71]);
});

test('restored Beach rope and last-column paint changes only masked native pixels and preserves opaque pack compatibility',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 paint(1465,128,[73,41,14,255]);paint(1471,130,[61,35,18,255]);paint(1472,130,[61,35,18,255]);
 expected.set([14,41,73],(767-128)*sourceStride+(1465-448)*3);
 expected.set([18,35,61],(767-130)*sourceStride+(1471-448)*3);
 // One pixel of the darker strip of the last column, in the sunlit far dune below the rope.
 paint(1471,188,[215,160,20,255]);expected.set([20,160,215],(767-188)*sourceStride+(1471-448)*3);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-beach');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(1472,130),[18,35,61]);
 assert.equal(center.every(value=>value===71),true);
 for(const key of ['beach','p4-clothescloset',null]){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(1465,128),[71,71,71]);
 }
 for(const key of ['p4-beachn','p4-beachr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(1465,128),[14,41,73]);assert.deepEqual(pixel(800,400),[0,0,0]);
 }
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-beach');
 assert.deepEqual(pixel(1465,128),[71,71,71]);assert.deepEqual(pixel(1471,130),[71,71,71]);assert.deepEqual(pixel(1471,188),[71,71,71]);
});

test('restored Toy Closet artwork replaces only its marked outer carpet pixels and preserves opaque pack compatibility',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // One pixel of each darker edge of the carpet: the left column, the right column and the bottom row.
 for(const [x,y,rgb] of [[448,500,[42,66,144]],[1471,600,[0,128,128]],[900,767,[30,137,169]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(447,500,[25,34,119,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-toycloset');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(447,500),[119,34,25]);
 assert.equal(center.every(value=>value===71),true);
 // The Clothes Closet keeps its whole native picture.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-clothescloset');
 assert.deepEqual(pixel(448,500),[71,71,71]);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-toycloset');
 assert.deepEqual(pixel(448,500),[71,71,71]);assert.deepEqual(pixel(900,767),[71,71,71]);
});

test('restored Back Yard artwork replaces the marked pixels of its last row and first column by day and is whole in other light',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels of the brighter last row, and one of the lawn in the first column.
 for(const [x,y,rgb] of [[448,767,[16,65,17]],[1000,767,[47,94,43]],[1471,767,[39,98,23]],[448,700,[33,65,43]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[33,40,14,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-backyard');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[14,40,33]);
 assert.equal(center.every(value=>value===71),true);
 // The night and overcast pictures are complete paintings.
 for(const key of ['p4-backyardn','p4-backyardr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(700,400),[3,2,1]);assert.deepEqual(pixel(1000,767),[43,94,47]);
 }
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-backyard');
 assert.deepEqual(pixel(1000,767),[71,71,71]);
});

test('restored Adoption Center uses its complete painting while other daytime rooms retain native artwork',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 art.set([12,34,56,255],(400*1920+800)*4);
 const at=(1079-400)*stride+800*3,pixel=()=>[...out.subarray(at,at+3)];
 for(const key of ['p4-adoptioncenter','p4-adoptioncentern','p4-adoptioncenterr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(),[56,34,12]);
 }
 for(const key of ['adoptioncenter','p4-backyard']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(),[71,71,71]);
 }
 fillWideRoomPixels(out,stride,center,sourceStride,null,'p4-adoptioncenter');
 assert.deepEqual(pixel(),[71,71,71]);
});

test('enabling the layout loads the last stock backdrop without a simulation tick',async()=>{
 const fetched=[];let changed;
 const setting={enabled:false,subscribe(fn){changed=fn;}};
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting,refresh(){}});
 owner.frame({key:'backyardn'});assert.deepEqual(fetched,[]);
 setting.enabled=true;changed(true);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-backyardn.jxl']);
});

test('widescreen restores each native center up to its edition-specific repaired borders',()=>{
 const stride=1920*3,classicStride=1024*3;
 const source=new Uint8Array(classicStride*768),art=new Uint8Array(1920*1080*4).fill(91);
 const wide=new Uint8Array(stride*1080);
 for(const [key,nativeWidth,nativeHeight] of [
  ['snowscene',1024,766],['snowscenen',1024,766],
  ['southseas',1023,767],['southseasn',1023,767],['southseasr',1023,767],
  ['p4-snowscene',1024,768],['p4-southseas',1024,768],
  ['p4-backyard',1024,768],
  ['familyroom',1024,768],['p4-familyroom',1023,768],
  ['kitchen',1024,768],['p4-kitchen',1023,768],
 ]){
  source.fill(23);
  fillWideRoomPixels(wide,stride,source,classicStride,art,key);
  for(const value of [23,47]){
   if(value===47){
    // While a new lighting variant decodes, keep the last valid edge artwork.
    source.fill(value);
    fillWideRoomPixels(wide,stride,source,classicStride,null,key);
   }
   const unchanged=new Uint8Array(classicStride).fill(91),corrected=unchanged.slice();
   unchanged.fill(value,0,nativeWidth*3);
   for(let y=0;y<768;y++){
    const i=(1079-y)*stride+448*3;
    assert.deepEqual(wide.subarray(i,i+classicStride),y<nativeHeight?unchanged:corrected,key+' row '+y);
   }
  }
 }
});

test('same-room lighting keeps the desktop wide until a replacement succeeds or definitively fails',async()=>{
 const waits=new Map(),sizes=[],installs=[];
 const view={fetch:url=>new Promise(resolve=>waits.set(url.split('wide-')[1].split('.')[0],resolve)),
  __REFRAMED_DESKTOP_PETZ__:true,__REFRAMED_PETZ_ROOM_RESIZE__:true,location:{assign:url=>sizes.push(url.split('/').at(-1))}};
 const rgba=new Uint8Array(1920*1080*4);
 rgba.set([173,2,249,255]);rgba.set([100,81,62,255],rgba.length-4);
 let installed;
 const doc={defaultView:view,createElement(){throw Error('The decoded backdrop already has native dimensions.');}};
 const workspace={style:{setProperty(){},removeProperty(){}},dataset:{}};
 let changed;const setting={enabled:true,subscribe(fn){changed=fn;}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace,setting,refresh(){},decode:async()=>({width:1920,height:1080,rgba}),
  install:(key,pixels)=>{installed=pixels;installs.push([key,Boolean(pixels)]);return Boolean(pixels);}});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const answer=(key,ok)=>waits.get(key)({ok,blob:async()=>({})});
 owner.frame({key:'salon',revision:1});assert.equal(owner.active(),true);
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 answer('salon',true);await settle();
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.frame({key:'salon',revision:1,presented:true});assert.equal(workspace.dataset.wideRoomLoading,undefined);
 assert.strictEqual(installed,rgba);
 assert.deepEqual([...installed.subarray(0,4),...installed.subarray(-4)],[173,2,249,255,100,81,62,255]);
 owner.frame({key:'salonn',revision:2});assert.equal(owner.active(),true);
 answer('salonn',true);await settle();assert.deepEqual(sizes,['wide']);
 owner.frame({key:'salonn',revision:3});assert.equal(owner.active(),true);
 owner.frame({key:'salonr',revision:4});assert.equal(owner.active(),true);
 answer('salonr',false);await settle();assert.equal(owner.active(),false);assert.deepEqual(sizes,['wide','classic']);
 assert.deepEqual(installs,[['salon',true],['salonn',true],['salonr',false]]);
 owner.frame({key:'salon',revision:5});answer('salon',true);await settle();
 owner.frame({key:'salonn',revision:6});setting.enabled=false;changed();
 assert.equal(owner.active(),false);assert.deepEqual(installs.at(-1),[null,false]);
 answer('salonn',true);await settle();assert.equal(owner.active(),false);
 setting.enabled=true;changed();answer('salonn',true);await settle();
 owner.frame({key:'backyard',revision:7});
 assert.equal(owner.active(),true);answer('backyard',true);await settle();assert.equal(owner.active(),true);
 owner.frame({key:'custom',revision:8});
 assert.deepEqual(installs.at(-1),[null,false]);assert.equal(owner.active(),false);
});


test('Family Room fetches the two sash states and the backdrop together and installs their buffers atomically',async()=>{
 const fetches=new Map(),installs=[];
 const view={fetch:url=>new Promise(resolve=>fetches.set(url,resolve))};
 const room=new Uint8Array(1920*1080*4),sashes=new Uint8Array(409*528*4);
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),
  setting:{enabled:true,subscribe(){}},refresh(){},decode:async bytes=>bytes===room?
   {width:1920,height:1080,rgba:room}:{width:409,height:528,rgba:sashes},
  install:(...args)=>{installs.push(args);return true;}});
 owner.frame({key:'p4-familyroomn',revision:9});
 const base='/content/images/wide-p4-familyroomn';
 assert.deepEqual([...fetches.keys()],[base+'.jxl',base+'-window.jxl']);
 fetches.get(base+'.jxl')({ok:true,blob:async()=>room});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(installs.length,0);
 fetches.get(base+'-window.jxl')({ok:true,blob:async()=>sashes});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(installs.length,1);assert.equal(installs[0][0],'p4-familyroomn');
 assert.strictEqual(installs[0][1],room);assert.equal(installs[0][2],9);assert.strictEqual(installs[0][3],sashes);
});

test('each wide Kitchen installs its own open fridge sprite, the restored one per lighting state',async()=>{
 const fetches=[],installs=[],backdrop=[],door=[],restoredDoor=[];
 const view={fetch:async url=>{fetches.push(url);return {ok:true,blob:async()=>({})};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('/wide-kitchen-fridge-door.jxl')?{width:261,height:366,rgba:door}:
   url.endsWith('fridge-door.jxl')?{width:236,height:397,rgba:restoredDoor}:{width:1920,height:1080,rgba:backdrop},
  install:(...args)=>{installs.push(args);return true;}});
 for(const [index,key] of ['kitchen','kitchenn','p4-kitchen','p4-kitchenn','salon'].entries()){
  owner.frame({key,revision:index+1});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),index<4?[key,backdrop,index+1,index<2?door:restoredDoor]:[key,backdrop,index+1]);
  if(index<4)assert.equal(installs.at(-1)[3],index<2?door:restoredDoor);
 }
 assert.deepEqual(fetches.filter(url=>url.endsWith('fridge-door.jxl')),['kitchen','kitchen','p4-kitchen','p4-kitchenn'].map(name=>'/content/images/wide-'+name+'-fridge-door.jxl'));
});
