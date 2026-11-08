import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('./native-nested-pet-save-fixture.mjs',import.meta.url),'utf8');
const body=source.slice(source.indexOf('export function acceptNestedSnapshot'),source.indexOf('export function inspectNestedPet'));
const {acceptNestedSnapshot}=await import('data:text/javascript,'+encodeURIComponent(body));
const valid=()=>({id:3002,state:40,inactive:0,parentLive:true,parentInArea:true,parentModule:'Toyz/Nest Bed.toy',canonicalBasket:true,members:1,target:19,parent:19,selected:[3002]});
test('resting source states preserve exact parent selection',()=>{for(const state of [40,41]){const s={...valid(),state};assert.equal(acceptNestedSnapshot(s),s);}});
test('pre-entry, wrong target, malformed membership and wrong selection cannot prove nested save',()=>{
 for(const patch of [{state:17},{state:39},{inactive:1},{parentLive:false},{parentInArea:false},{parentModule:'Toyz/Wicker Basket.toy'},{canonicalBasket:false},{members:0},{members:2},{target:20},{selected:[]},{selected:[3002,3004]},{selected:[3004]}])assert.throws(()=>acceptNestedSnapshot({...valid(),...patch}),/resting Nest Bed/);
});
