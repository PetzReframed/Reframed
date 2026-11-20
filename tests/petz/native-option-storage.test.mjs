import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
function fixture(){const events=[],owner=new Uint8Array(0x3000).fill(0xa5),handle={},world={regOpenKeyExA(root,path,zero,access,out){events.push(['open',root,path,zero,access]);out.field0=handle;return 0;},regCloseKey(key){assert.equal(key,handle);events.push(['close']);return 0;}};const api=createNativeOptionStorage(world);api.initialize(owner);return{events,owner,world,api,handle};}
test('static names retain padding; missing values preserve bytes and close the acquired key',()=>{
 const f=fixture(),out=new Int32Array([-1]);assert.equal(f.owner[128],165);assert.equal(f.owner[0x1080],165);assert.equal(f.owner[0x2080],165);
 f.world.regQueryValueExA=(h,name,reserved,type,data,count)=>{assert.equal(h,f.handle);assert.equal(name,'Day-Night Mode');assert.equal(reserved,null);assert.equal(type,null);assert.equal(count[0],4);return 2;};
 assert.equal(f.api.read(f.owner,'Day-Night Mode',out,4,3,0),false);assert.equal(out[0],-1);assert.deepEqual(f.events,[['open',0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f],['close']]);
});
test('query writes directly to output without type filtering and failed open never queries/closes',()=>{
 const f=fixture(),out=new Uint8Array(4);f.world.regQueryValueExA=(_h,_n,_r,_t,data,count)=>{data[0]=3;count[0]=1;return 0;};assert.equal(f.api.read(f.owner,'value',out,4,123,1),true);assert.equal(out[0],3);assert.equal(f.events[0][4],0x20019);
 f.world.regOpenKeyExA=()=>5;f.world.regQueryValueExA=()=>{throw Error('unreachable');};f.events.length=0;assert.equal(f.api.read(f.owner,'value',out,4,3,0),false);assert.equal(f.events.length,0);
});
test('large option reads use actual CRT length/EOF/close chain; short reads retain native open-file prefix',()=>{
 for(const short of [false,true]){const f=fixture(),file={},out=new Uint8Array(2049);f.world.regQueryValueExA=(_h,_n,_r,_t,data,count)=>{assert.equal(count[0],260);data.set([120,0]);return 0;};f.world.fopen=(path,mode)=>{assert.deepEqual([path,mode],['x','rb']);return file;};f.world.fread=(data,size,count,stream)=>{assert.equal(stream,file);assert.deepEqual([size,count],[1,2049]);data[0]=77;return short?1:2049;};f.world.fgetc=()=>{f.events.push(['eof']);return -1;};f.world.fclose=()=>{f.events.push(['fclose']);return 0;};assert.equal(f.api.read(f.owner,'large',out,2049,3,0),!short);assert.equal(out[0],77);assert.deepEqual(f.events.slice(1),short?[['close']]:[['eof'],['fclose'],['close']]);}
});
