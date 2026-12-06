import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserWideRoom} from '../../web/petz/browser-wide-room.js';
import {wideSouthSeasWater} from '../../web/petz/wide-room-geometry.js';

const keys=['p4-southseas','p4-southseasn','p4-southseasr'];
const workspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('only restored South Seas room variants request a foreground water layer',()=>{
 for(const key of keys)assert.deepEqual(wideSouthSeasWater(key),{x:0,y:560,width:1920,height:520,states:2,file:key+'-water'});
 for(const key of [null,'southseas','southseasn','southseasr','p4-southseastrn','p4-beach'])assert.equal(wideSouthSeasWater(key),null);
});

test('each restored South Seas backdrop waits for water from its matching lighting state',async()=>{
 const requests=[],installs=[],backdrop=[],water=new Uint8Array(1920*1040*4);let finishWater;
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return{ok:true,blob:async()=>url};
 }}}},workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-water.jxl')?new Promise(resolve=>{finishWater=()=>resolve({width:1920,height:1040,rgba:water});}):
   {width:1920,height:1080,rgba:backdrop},install:(...args)=>{installs.push(args);return true;}});
 for(const [index,key]of keys.entries()){
  owner.frame({key,revision:index+1});await settle();
  assert.equal(installs.length,index,'the cut-out backdrop remains hidden until the water layer is ready');
  finishWater();await settle();
  assert.deepEqual(installs.at(-1),[key,backdrop,index+1,water]);
 }
 assert.deepEqual(requests.filter(url=>url.endsWith('-water.jxl')),keys.map(key=>'/content/images/wide-'+key+'-water.jxl'));
});

test('missing, incorrectly sized or truncated South Seas water falls back without exposing the cut-out foreground',async()=>{
 for(const key of keys)for(const failure of ['missing','dimensions','pixels']){
  const installs=[],room=workspace();
  const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>({
   ok:!(failure==='missing'&&url.endsWith('-water.jxl')),blob:async()=>url,
  })}}},workspace:room,setting:{enabled:true,subscribe(){}},refresh(){},
   decode:async(_blob,url)=>url.endsWith('-water.jxl')?{width:1920,height:failure==='dimensions'?1039:1040,rgba:new Uint8Array(4)}:
    {width:1920,height:1080,rgba:[]},install:(...args)=>{installs.push(args);return false;}});
  owner.frame({key,revision:4});await settle();
  assert.deepEqual(installs,[[key,null,4]],`${key}: ${failure}`);
  assert.equal(owner.active(),false);assert.equal(room.dataset.wideRoomLoading,undefined);
 }
});

test('an obsolete South Seas water decode cannot replace the current lighting state',async()=>{
 const pending=new Map(),installs=[],backdrop=[],water=new Uint8Array(1920*1040*4);
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-water.jxl')?new Promise(resolve=>pending.set(url,resolve)):{width:1920,height:1080,rgba:backdrop},
  install:(...args)=>{installs.push(args);return true;}});
 owner.frame({key:'p4-southseasn',revision:1});await settle();
 owner.frame({key:'p4-southseasr',revision:2});await settle();
 pending.get('/content/images/wide-p4-southseasn-water.jxl')({width:1920,height:1040,rgba:water});await settle();
 assert.deepEqual(installs,[]);
 pending.get('/content/images/wide-p4-southseasr-water.jxl')({width:1920,height:1040,rgba:water});await settle();
 assert.deepEqual(installs,[['p4-southseasr',backdrop,2,water]]);
});
