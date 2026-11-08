import test from 'node:test';import assert from 'node:assert/strict';
import {classifyWrestlingResidency} from './native-snow-selected-slide-residency.mjs';
function fixture(){const allocation={};const rows=[{token:1,allocation,id:3000,live:true,canonical:true,canonicalHost:true,inactive:0,state:74,peer:2,host:202,ownHost:201},{token:2,id:100,live:true,canonical:true,canonicalHost:true,inactive:0,state:73,peer:1,host:99,ownHost:202}];return{rows,expectedToken:1,expectedOwner:allocation,expectedId:3000,area:99,children:new Map([[202,[1]],[99,[2]]])};}
test('exact reciprocal wrestling chain reaches room without infant carried references',()=>{const f=fixture(),before=JSON.stringify([...f.children]);const r=classifyWrestlingResidency(f);assert.equal(r.valid,true);assert.equal(r.mode,'wrestling');assert.deepEqual(r.chain.map(x=>x.id),[3000,100]);assert.equal(JSON.stringify([...f.children]),before);});
test('native drop represented by direct reciprocal membership remains valid',()=>{const f=fixture();f.rows[0].host=99;f.rows[0].state=1;f.children.set(99,[1,2]);f.children.set(202,[]);assert.equal(classifyWrestlingResidency(f).mode,'direct');});
test('cycle, off-room, deleted, missing registry, inactive and malformed vectors reject',()=>{for(const mutate of[
 f=>{f.rows[1].host=201;f.children.set(201,[2]);},f=>{f.rows[1].host=98;f.children.set(98,[2]);},f=>f.rows[1].live=false,f=>f.rows.pop(),f=>f.rows[0].inactive=1,f=>f.rows[1].inactive=1,f=>f.children.set(202,[]),f=>f.children.set(202,[1,1]),f=>f.rows.push({...f.rows[1]}),f=>f.rows[0].id=3001,f=>f.rows[1].canonicalHost=false,f=>f.rows[0].peer=0,f=>f.rows[1].state=1]){const f=fixture();mutate(f);assert.equal(classifyWrestlingResidency(f).valid,false);}});
test('Case and cursor are forbidden even with forged reciprocal wrestling fields and current-room chain',()=>{for(const id of[100,201]){const f=fixture();f.rows[1].id=id;f.rows[1].canonical=false;assert.equal(classifyWrestlingResidency(f).reason,'unsupported-owner');}});

test('recycled token with same ID and pending deletion cannot masquerade as original live actor',()=>{
 const recycled=fixture();recycled.rows[0]={...recycled.rows[0],allocation:{}};assert.equal(classifyWrestlingResidency(recycled).reason,'expected-allocation-changed');
 for(const index of[0,1]){const f=fixture();f.rows[index].pendingDeletion=true;assert.equal(classifyWrestlingResidency(f).reason,'pending-deletion-owner');}
});
