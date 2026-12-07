import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserWideRoom} from '../../web/petz/browser-wide-room.js';
import {wideSouthSeasWater,wideBeachLighting} from '../../web/petz/wide-room-geometry.js';

const keys=['p4-southseas','p4-southseasn','p4-southseasr'];
const workspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('only restored South Seas room variants use the native Beach wave source',()=>{
 for(const key of keys)assert.deepEqual(wideSouthSeasWater(key),{x:0,y:560,source:'beach'});
 for(const key of [null,'southseas','southseasn','southseasr','p4-southseastrn','p4-beach'])assert.equal(wideSouthSeasWater(key),null);
});

test('South Seas installs its backdrop and matching ship palette without requesting a wave atlas',async()=>{
 const requests=[],installs=[],backdrop=[],palette=[1];
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return{ok:true,blob:async()=>url};
 }}}},workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?{width:256,height:1,rgba:palette}:{width:1920,height:1080,rgba:backdrop},
  install:(...args)=>{installs.push(args);return true;}});
 for(const [index,key]of keys.entries()){
  owner.frame({key,revision:index+1});await settle();
  assert.equal(installs.length,index+1);
  assert.deepEqual(installs.at(-1),index?[key,backdrop,index+1,palette]:[key,backdrop,index+1]);
 }
 assert.deepEqual(requests,keys.flatMap(key=>['/content/images/wide-'+key+'.jxl',
  ...(wideBeachLighting(key)?['/content/images/wide-'+wideBeachLighting(key).file+'.jxl']:[])]));
 assert.equal(wideBeachLighting('p4-southseas'),null);
 for(const suffix of['n','r'])assert.deepEqual(wideBeachLighting('p4-southseas'+suffix),{width:256,height:1,file:'p4-beach'+suffix+'-lighting'});
});

test('unavailable South Seas art and rejected native wave resources fall back to Classic',async()=>{
 for(const key of keys)for(const failure of ['missing','dimensions','resource']){
  const installs=[],room=workspace();
  const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>({
   ok:failure!=='missing',blob:async()=>url,
  })}}},workspace:room,setting:{enabled:true,subscribe(){}},refresh(){},
   decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?{width:256,height:1,rgba:[]}:{width:1920,height:failure==='dimensions'?1079:1080,rgba:[]},
   install:(...args)=>{installs.push(args);return false;}});
  owner.frame({key,revision:4});await settle();
  const candidate=wideBeachLighting(key)?[key,[],4,[]]:[key,[],4];
  assert.deepEqual(installs,failure==='resource'?[candidate,[key,null,4]]:[[key,null,4]],`${key}: ${failure}`);
  assert.equal(owner.active(),false);assert.equal(room.dataset.wideRoomLoading,undefined);
 }
});

test('an obsolete South Seas backdrop decode cannot replace the current lighting state',async()=>{
 const pending=new Map(),installs=[],backdrop=[],palette=[1];
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>new Promise(resolve=>pending.set(url,resolve)),
  install:(...args)=>{installs.push(args);return true;}});
 owner.frame({key:'p4-southseasn',revision:1});await settle();
 owner.frame({key:'p4-southseasr',revision:2});await settle();
 pending.get('/content/images/wide-p4-southseasn.jxl')({width:1920,height:1080,rgba:backdrop});await settle();
 pending.get('/content/images/wide-p4-beachn-lighting.jxl')({width:256,height:1,rgba:palette});await settle();
 assert.deepEqual(installs,[]);
 pending.get('/content/images/wide-p4-southseasr.jxl')({width:1920,height:1080,rgba:backdrop});await settle();
 assert.deepEqual(installs,[],'the current backdrop waits for its matching ship palette');
 pending.get('/content/images/wide-p4-beachr-lighting.jxl')({width:256,height:1,rgba:palette});await settle();
 assert.deepEqual(installs,[['p4-southseasr',backdrop,2,palette]]);
});

test('a missing or invalid South Seas ship palette cannot install a bright ship over the night backdrop',async()=>{
 for(const key of keys.slice(1))for(const failure of['missing','dimensions']){
  const installs=[],room=workspace();
  const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>({
   ok:!(failure==='missing'&&url.endsWith('-lighting.jxl')),blob:async()=>url,
  })}}},workspace:room,setting:{enabled:true,subscribe(){}},refresh(){},
   decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?{width:255,height:1,rgba:[]}:{width:1920,height:1080,rgba:[]},
   install:(...args)=>{installs.push(args);return true;}});
  owner.frame({key,revision:7});await settle();
  assert.deepEqual(installs,[[key,null,7]]);assert.equal(owner.active(),false);
 }
});
