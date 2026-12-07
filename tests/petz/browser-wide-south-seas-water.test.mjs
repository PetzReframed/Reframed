import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserWideRoom} from '../../web/petz/browser-wide-room.js';
import {wideSouthSeasWater} from '../../web/petz/wide-room-geometry.js';

const keys=['p4-southseas','p4-southseasn','p4-southseasr'];
const workspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('only restored South Seas room variants use the native Beach wave source',()=>{
 for(const key of keys)assert.deepEqual(wideSouthSeasWater(key),{x:0,y:560,source:'beach'});
 for(const key of [null,'southseas','southseasn','southseasr','p4-southseastrn','p4-beach'])assert.equal(wideSouthSeasWater(key),null);
});

test('each South Seas lighting variant installs its backdrop without requesting a wave atlas',async()=>{
 const requests=[],installs=[],backdrop=[];
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return{ok:true,blob:async()=>url};
 }}}},workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async()=>({width:1920,height:1080,rgba:backdrop}),install:(...args)=>{installs.push(args);return true;}});
 for(const [index,key]of keys.entries()){
  owner.frame({key,revision:index+1});await settle();
  assert.equal(installs.length,index+1);
  assert.deepEqual(installs.at(-1),[key,backdrop,index+1]);
 }
 assert.deepEqual(requests,keys.map(key=>'/content/images/wide-'+key+'.jxl'));
});

test('unavailable South Seas art and rejected native wave resources fall back to Classic',async()=>{
 for(const key of keys)for(const failure of ['missing','dimensions','resource']){
  const installs=[],room=workspace();
  const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>({
   ok:failure!=='missing',blob:async()=>url,
  })}}},workspace:room,setting:{enabled:true,subscribe(){}},refresh(){},
   decode:async()=>({width:1920,height:failure==='dimensions'?1079:1080,rgba:[]}),
   install:(...args)=>{installs.push(args);return false;}});
  owner.frame({key,revision:4});await settle();
  assert.deepEqual(installs,failure==='resource'?[[key,[],4],[key,null,4]]:[[key,null,4]],`${key}: ${failure}`);
  assert.equal(owner.active(),false);assert.equal(room.dataset.wideRoomLoading,undefined);
 }
});

test('an obsolete South Seas backdrop decode cannot replace the current lighting state',async()=>{
 const pending=new Map(),installs=[],backdrop=[];
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace:workspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>new Promise(resolve=>pending.set(url,resolve)),
  install:(...args)=>{installs.push(args);return true;}});
 owner.frame({key:'p4-southseasn',revision:1});await settle();
 owner.frame({key:'p4-southseasr',revision:2});await settle();
 pending.get('/content/images/wide-p4-southseasn.jxl')({width:1920,height:1080,rgba:backdrop});await settle();
 assert.deepEqual(installs,[]);
 pending.get('/content/images/wide-p4-southseasr.jxl')({width:1920,height:1080,rgba:backdrop});await settle();
 assert.deepEqual(installs,[['p4-southseasr',backdrop,2]]);
});
