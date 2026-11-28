import assert from 'node:assert/strict';
import test from 'node:test';
import {fillWideRoomPixels} from '../../web/petz/native-wide-room.js';
import {createBrowserWideRoom,wideRoomPlacement} from '../../web/petz/browser-wide-room.js';

test('both side areas fit around the original center at each window size',()=>{
 for(const [w,h] of [[1920,1120],[1280,720],[400,640]]){
  const fit=wideRoomPlacement(w,h,22);
  assert.ok(fit.width<=w+1e-9&&fit.height<=h+1e-9);
  assert.ok(Math.abs(fit.width-1366*fit.scale)<1e-9);
  assert.ok(Math.abs(fit.height-(768*fit.scale+22))<1e-9);
  assert.ok(Math.abs(((171+512)*fit.scale)/fit.width-0.5)<1e-9);
 }
});

test('only the room can grow beyond Classic scale on a large monitor',()=>{
 for(const [w,h] of [[1920,1120],[2560,1440],[3840,2160]]){
  const fit=wideRoomPlacement(w,h,22);
  assert.equal(fit.width,1920);
  assert.equal(fit.height-768*fit.scale,22);
  assert.ok(Math.abs(fit.foregroundScale*fit.scale-1)<1e-9);
 }
 const small=wideRoomPlacement(1024,720,22);
 assert.ok(small.scale<1);
 assert.equal(small.foregroundScale,1);
});

test('leaving the room during decode prevents an obsolete backdrop from appearing',async()=>{
 let fetched=[],finish;
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:true,blob:async()=>({})};}},
  createElement(){assert.fail('stale picture reached the document');}};
 const setting={enabled:true,subscribe(){}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},setting,refresh(){},decode:()=>new Promise(resolve=>{finish=resolve;})});
 owner.frame({key:'familyroom'});await new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'custom'});finish({width:480,height:1080});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-familyroom.jxl']);
 assert.equal(owner.active(),false);
});

test('a failed optional variant leaves the native layout in place',async()=>{
 let fetched=0;
 const doc={defaultView:{fetch:async()=>{fetched++;return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},setting:{enabled:true,subscribe(){}},refresh(){}});
 owner.frame({key:'familyroomr'});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(owner.active(),false);
 owner.frame({key:'familyroomr',x:100});assert.equal(fetched,1);
});

test('wide DIB retains the original scanlines and places both generated halves at their outside edges',()=>{
 const stride=4100,center=new Uint8Array(3072*768),wings=new Uint8Array(342*768*4);
 center.set([7,8,9],767*3072);center.set([10,11,12],3072-3);
 wings.set([1,2,3,255]);wings.set([4,5,6,255],wings.length-4);
 const wide=new Uint8Array(stride*768);fillWideRoomPixels(wide,stride,center,3072,wings);
 assert.deepEqual([...wide.slice(767*stride,767*stride+3)],[3,2,1]);
 assert.deepEqual([...wide.slice(767*stride+171*3,767*stride+172*3)],[7,8,9]);
 assert.deepEqual([...wide.slice(1194*3,1195*3)],[10,11,12]);
 assert.deepEqual([...wide.slice(1365*3,1366*3)],[6,5,4]);
});

test('enabling the layout loads the last stock backdrop without a simulation tick',async()=>{
 const fetched=[];let changed;
 const setting={enabled:false,subscribe(fn){changed=fn;}};
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},setting,refresh(){}});
 owner.frame({key:'backyardn'});assert.deepEqual(fetched,[]);
 setting.enabled=true;changed(true);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-backyardn.jxl']);
});

test('same-room lighting keeps the desktop wide until a replacement succeeds or definitively fails',async()=>{
 const waits=new Map(),sizes=[],installs=[];
 const view={fetch:url=>new Promise(resolve=>waits.set(url.split('wide-')[1].split('.')[0],resolve)),
  __REFRAMED_DESKTOP_PETZ__:true,__REFRAMED_PETZ_ROOM_RESIZE__:true,location:{assign:url=>sizes.push(url.split('/').at(-1))}};
 const ctx={createImageData:()=>({data:{set(){}}}),putImageData(){},drawImage(){},getImageData:()=>({data:new Uint8Array(1)})};
 const doc={defaultView:view,createElement:()=>({getContext:()=>ctx})};
 const workspace={style:{setProperty(){},removeProperty(){}},dataset:{}};
 let changed;const setting={enabled:true,subscribe(fn){changed=fn;}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace,setting,refresh(){},decode:async()=>({width:480,height:1080,rgba:[]}),
  install:(key,wings)=>{installs.push([key,Boolean(wings)]);return Boolean(wings);}});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const answer=(key,ok)=>waits.get(key)({ok,blob:async()=>({})});
 owner.frame({key:'salon',revision:1});answer('salon',true);await settle();
 owner.frame({key:'salonn',revision:2});assert.equal(owner.active(),true);
 answer('salonn',true);await settle();assert.deepEqual(sizes,['wide']);
 owner.frame({key:'salonn',revision:3});await settle();assert.equal(owner.active(),true);
 owner.frame({key:'salonr',revision:4});assert.equal(owner.active(),true);
 answer('salonr',false);await settle();assert.equal(owner.active(),false);assert.deepEqual(sizes,['wide','classic']);
 assert.deepEqual(installs,[['salon',true],['salonn',true],['salonr',false]]);
 owner.frame({key:'salon',revision:5});answer('salon',true);await settle();
 owner.frame({key:'salonn',revision:6});setting.enabled=false;changed();
 assert.equal(owner.active(),false);assert.deepEqual(installs.at(-1),[null,false]);
 answer('salonn',true);await settle();assert.equal(owner.active(),false);
 setting.enabled=true;changed();answer('salonn',true);await settle();
 owner.frame({key:'backyard',revision:7});
 assert.equal(owner.active(),false);answer('backyard',true);await settle();assert.equal(owner.active(),true);
 owner.frame({key:'custom',revision:8});
 assert.deepEqual(installs.at(-1),[null,false]);assert.equal(owner.active(),false);
});
